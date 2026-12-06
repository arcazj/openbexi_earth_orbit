import base64, json, re, sys
from pathlib import Path
from encode import HTML, IMAGES, OUT, PLATES, file
import gzip,hashlib
# One opaque single-byte data block. Escape bytes rewritten or special in raw-text HTML.
BOOT=r"""</script><script>(async()=>{const s=document.getElementById('archive').textContent,d=new TextDecoder('windows-1252'),map=new Uint8Array(65536);for(let b=0;b<256;b++)map[d.decode(Uint8Array.of(b)).charCodeAt(0)]=b;const raw=new Uint8Array(s.length);let n=0;for(let i=0;i<s.length;i++){let b=map[s.charCodeAt(i)];if(b===255)b=[0,13,60,255][map[s.charCodeAt(++i)]-1];raw[n++]=b}const stream=new Blob([raw.subarray(0,n)]).stream().pipeThrough(new DecompressionStream('gzip'));const html=await new Response(stream).text();document.open();document.write(html);document.close()})().catch(e=>document.body.textContent=e.message)</script>"""
def pack(html,name):
    c=gzip.compress(html,compresslevel=9,mtime=0)
    data=c.replace(b'\xff',b'\xff\4').replace(b'\0',b'\xff\1').replace(b'\r',b'\xff\2').replace(b'<',b'\xff\3')
    head=b'<!doctype html><html><head><meta charset="windows-1252"><title>M31 offline sky viewer</title></head><body><script id="archive" type="application/octet-stream">'
    path=OUT/(name+'.html')
    path.write_bytes(head+data+BOOT.encode('ascii'))
    return dict(bytes=path.stat().st_size,innerBytes=len(html),gzipBytes=len(c),transportAndDecoderBytes=path.stat().st_size-len(c),sha256=hashlib.sha256(path.read_bytes()).hexdigest())
def transcode(key):
    def change(m):
        name=m[2].decode()
        if key=='control3' and name in PLATES[:3]: return m[0]
        if key=='hybrid' and not name.startswith(('dss-sky/sky-','offline-sky/ring-')):
            return m[0]
        data=file('avif45' if key in ('hybrid','control3') else key,name).read_bytes()
        ext='avif' if data[4:8]==b'ftyp' else 'webp' if data.startswith(b'RIFF') else 'jpeg'
        return m[1]+b'data:image/'+ext.encode()+b';base64,'+base64.b64encode(data)+m[5]
    return IMAGES.sub(change,HTML)
if __name__=='__main__':
    keys=sys.argv[1:]
    for k in keys:
        if k=='lossless': html=HTML
        elif k.startswith('residual'):
            std='lossless' if k=='residual1' else 'avif45'
            html=HTML if std=='lossless' else transcode(std)
            header=Path(__file__).with_name('predict.js').read_bytes()
            config=json.loads((OUT/(k+'-config.json')).read_bytes())
            for name,p in config.items():
                encoded=(OUT/(k+'-'+name.split('/')[-1]+'.webp')).read_bytes()
                r=re.compile(rb'(<script [^>]+id="survey/'+re.escape(name.encode())+rb'">)[^<]+')
                html,count=r.subn(lambda m:m[1]+b'data:image/webp;base64,'+base64.b64encode(encoded),html)
                assert count==1
            helper=b'<script>'+header+b'\nwindow.m31Residuals='+json.dumps(config,separators=(',',':')).encode()+b';</script>'
            html=html.replace(b'<script type="module">',helper+b'<script type="module">',1)
            anchor=b'let e=new Image;return e.src=document.getElementById("survey/"+i).textContent'
            assert html.count(anchor)==1
            html=html.replace(anchor,b'if(window.m31Residuals[i]){const image=await reconstruct(i);t.throwIfAborted();return image}'+anchor)
        else:html=transcode(k)
        result=pack(html,k)
        if k.startswith('residual'):result['predictionDecoderAndConfigBytesBeforePacking']=len(helper)
        (OUT/(k+'-size.json')).write_text(json.dumps(result))
        print(k,result,flush=True)
