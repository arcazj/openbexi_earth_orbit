async function platePixels(url) {
    const image = new Image();
    image.src = url;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = image.width; canvas.height = image.height;
    const ctx = canvas.getContext('2d', {willReadFrequently:true});
    ctx.drawImage(image,0,0);
    return ctx.getImageData(0,0,image.width,image.height);
}
function predictRow(config, parents, row, output) {
    const {w,h,scale}=config;
    const v=(h/2-row-.5)*scale;
    for(let x=0;x<w;x++){
        const u=(x+.5-w/2)*scale;
        const i=3*x;
        output[i]=output[i+1]=output[i+2]=0;
        for(let n=0;n<parents.length;n++){
            const {axes:a,scale:s}=config.parents[n], p=parents[n];
            const depth=a[6]*u+a[7]*v+a[8];
            if(depth<=0)continue;
            const px=p.width/2-.5+(a[0]*u+a[1]*v+a[2])/(s*depth);
            const py=p.height/2-.5-(a[3]*u+a[4]*v+a[5])/(s*depth);
            if(px<0||py<0||px>=p.width-1||py>=p.height-1)continue;
            const bx=Math.floor(px),by=Math.floor(py),fx=px-bx,fy=py-by;
            const j=4*(by*p.width+bx), k=j+4*p.width;
            for(let c=0;c<3;c++)output[i+c]=Math.round((1-fy)*((1-fx)*p.data[j+c]+fx*p.data[j+4+c])+fy*((1-fx)*p.data[k+c]+fx*p.data[k+4+c]));
            break;
        }
    }
}
async function reconstruct(name){
    const cfg=window.m31Residuals[name], source=n=>document.getElementById('survey/'+n).textContent;
    const [r,...parents]=await Promise.all([name,...cfg.parents.map(p=>p.file)].map(n=>platePixels(source(n))));
    let alpha;
    if(cfg.alpha){
        const compressed=Uint8Array.from(atob(cfg.alpha),c=>c.charCodeAt(0));
        alpha=new Uint8Array(await new Response(new Blob([compressed]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
    }
    const canvas=document.createElement('canvas'); canvas.width=cfg.w;canvas.height=cfg.h;
    const ctx=canvas.getContext('2d'), img=ctx.createImageData(cfg.w,cfg.h);
    const row=new Uint8Array(3*cfg.w);
    for(let y=0;y<cfg.h;y++){
        predictRow(cfg,parents,y,row);
        for(let x=0;x<cfg.w;x++){
            const i=4*(y*cfg.w+x);
            for(let c=0;c<3;c++){
                const z=r.data[i+c],delta=(z&1)?-(z+1)/2:z/2;
                const value=row[3*x+c]+cfg.step*delta;
                img.data[i+c]=cfg.step===1?value&255:value;
            }
            img.data[i+3]=alpha?alpha[i/4]:255;
        }
    }
    ctx.putImageData(img,0,0);return canvas;
}
