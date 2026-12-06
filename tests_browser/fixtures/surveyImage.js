import { patch } from '../../js/skySurvey.js';

// Compare screen pixels with the corresponding pixels of a TAN survey plate, excluding UI and labels.
export async function surveyImageCorrelation(page, file, arcsecPerPixel,
    {offsetX=0,offsetY=0,centre,plate,left=.21,right=.79} = {}) {
    let axes = [[1,0,0],[0,1,0],[0,0,1]];
    if (plate && centre) {
        const view = patch(centre,1,1,1);
        axes = [plate.west,plate.north,plate.direction].map(axis =>
            [axis.dot(view.west),axis.dot(view.north),axis.dot(view.direction)]);
    }
    const shot = await page.locator('#gaiaViewport canvas').screenshot({
        scale:'css', style:'#gaiaViewport > :not(canvas) { visibility: hidden !important; }'
    });
    return page.evaluate(async ({screenshot,file,arcsecPerPixel,offsetX,offsetY,axes,left,right}) => {
        async function pixels(src) {
            const image = new Image();
            image.src = src;
            await image.decode();
            const canvas = document.createElement('canvas');
            canvas.width = image.width;
            canvas.height = image.height;
            const ctx = canvas.getContext('2d');
            ctx.drawImage(image,0,0);
            return ctx.getImageData(0,0,image.width,image.height);
        }
        const screen = await pixels('data:image/png;base64,'+screenshot);
        const photo = await pixels(document.getElementById('survey/'+file)?.textContent ?? '/textures/'+file);
        const fov = parseFloat(document.querySelector('#gaiaFieldScale').textContent.split('vertical field ')[1]);
        const screenStep = 2*Math.tan(fov*Math.PI/360)/screen.height;
        const plateStep = arcsecPerPixel*Math.PI/(180*3600);
        const dot = (axis,u,v) => axis[0]*u + axis[1]*v + axis[2];
        const green = (p,x,y) => p.data[4*(Math.floor(y)*p.width+Math.floor(x))+1];
        let n=0,sx=0,sy=0,sxx=0,syy=0,sxy=0;
        for (let y=Math.floor(.21*screen.height); y<.79*screen.height; y+=3) {
            for (let x=Math.floor(left*screen.width); x<right*screen.width; x+=3) {
                const u = (x+.5-screen.width/2-offsetX)*screenStep;
                const v = (screen.height/2+offsetY-y-.5)*screenStep;
                const depth = dot(axes[2],u,v);
                if (depth <= 0) continue;
                const px = photo.width/2 + dot(axes[0],u,v)/(depth*plateStep);
                const py = photo.height/2 - dot(axes[1],u,v)/(depth*plateStep);
                if (px<0 || py<0 || px>=photo.width || py>=photo.height) continue;
                const a = green(screen,x,y), b = green(photo,px,py);
                n++; sx+=a; sy+=b; sxx+=a*a; syy+=b*b; sxy+=a*b;
            }
        }
        return (n*sxy-sx*sy)/Math.sqrt((n*sxx-sx*sx)*(n*syy-sy*sy));
    }, {screenshot:shot.toString('base64'),file,arcsecPerPixel,offsetX,offsetY,axes,left,right});
}
