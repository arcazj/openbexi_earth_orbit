"""Deployed exteriors in metres. The camera direction is in the authored body frame."""
import math

if __package__:
    from .build_orbit_models import Surface, aim_z, unit
    from .telescope_finishes import SOLAR
else:
    from build_orbit_models import Surface, aim_z, unit
    from telescope_finishes import SOLAR


GOLD, SILVER, DARK = ("Gold observatory insulation", "Silver observatory insulation", "Graphite observatory insulation")
ALLOY, RIM, BLACK = "Structural alloy", "Polished instrument alloy", "Recessed optical lining"
GLASS, MIRROR, WHITE = "Optical glass", "Telescope mirror", "White reflector coating"
TRIM = "Panel edge tape"
SILVER_PLATE, GOLD_PLATE = "Silver thermal panel", "Gold thermal foil"
VIEWS = {
    "gaia": (.75,.93,.75), "hipparcos": (.34,-1,.74), "euclid": (.96,.66,.86),
    "chandra": (.45,-1,.94), "xmm-newton": (.38,-1,-1.06), "fermi": (.33,-1,.54),
    "kepler": (1,-.54,.84), "tess": (.26,-1,.85), "spitzer": (.74,.98,.72),
    "wise": (.8,.85,.68), "spherex": (1,.62,.78), "herschel": (.95,.56,1.05),
    "planck": (1,-.94,1.32),
}


def radial(a,r,z):
    return (r*math.cos(a),r*math.sin(a),z)


def offset(center,axis,d):
    return tuple(x+d*u for x,u in zip(center,axis))


def disk(g,name,d,h,center,material,axis=(0,0,1),sides=48):
    g.part(name,"cylinder",material,(d,d,h),center,aim_z(axis),sides)


def ring(g,name,d,h,center,material=RIM,axis=(0,0,1),sides=48):
    g.part(name,"thin annulus",material,(d,d,h),center,aim_z(axis),sides)


def drum(g,name,d,h,z,finish,sides=48,bands=2):
    """Closed structural core, insulation with a cylindrical unwrap, edge clamps."""
    disk(g,name+" bulkhead",d*.996,h,(0,0,z),ALLOY,sides=sides)
    g.part(name,"foil sleeve",finish,(d,d,h),(0,0,z),sides=sides)
    for i in range(bands):
        ring(g,"Clamp rings",d*1.012,min(.037,h*.043),(0,0,z+h*(i/(bands-1)-.5)),sides=sides)
    for i in range(min(8,sides)):
        a = round(i*sides/min(8,sides))*math.tau/sides
        for end in (-1,1):
            g.part("Fasteners","box",TRIM,(d*.022,d*.022,h*.036),radial(a,d*.502,z+end*h*.44))


def bus(g,size,z,finish=GOLD):
    """Chamfered equipment module with removable panels and a launch interface."""
    w,d,h = size
    g.part("Service module","blanketed chassis",finish,size,(0,0,z))
    for sign in (-1,1):
        for i in (-1,0,1):
            y = sign*d*.505
            g.part("Equipment panels","box",ALLOY,(w*.23,d*.021,h*.65),(i*w*.26,y,z))
            g.part("Equipment panels","box",WHITE if i==0 else RIM,
                   (w*.20,d*.012,h*.57),(i*w*.26,y*1.027,z))
            for j in (-1,1):
                g.part("Fasteners","box",TRIM,(w*.028,d*.021,h*.08),
                       (i*w*.26+w*.074*j,y*1.047,z+.21*h))
        for i in (-1,1):
            g.part("Thruster nozzles","frustum",BLACK,(w*.091,w*.091,h*.17),
                   (sign*.34*w,i*.36*d,z-h*.56),sides=16)
    ring(g,"Launch interface",.69*min(w,d),.12*h,(0,0,z-h*.545),ALLOY)


def aperture(g,name,d,center,axis=(0,0,1),lens=GLASS):
    """Deep light trap with a recessed coated entrance and multiple knife edges."""
    axis=unit(axis)
    disk(g,name+" coated entrance",d*.95,d*.018,offset(center,axis,d*.011),lens,axis)
    ring(g,name+" outer collar",d,d*.19,offset(center,axis,d*.09),ALLOY,axis)
    ring(g,name+" black lining",d*.94,d*.19,offset(center,axis,d*.095),BLACK,axis)
    for j in range(4):
        ring(g,"Knife edges",d*.88,d*.009,offset(center,axis,d*(.042+.041*j)),BLACK,axis,36)
    ring(g,name+" bezel",d*1.01,d*.012,offset(center,axis,d*.185),RIM,axis)


def struts(g,r,z,focus,d):
    for i in range(3):
        p = radial(math.tau*i/3,r,z)
        g.rod("Secondary support",p,focus,d*.092,ALLOY)
        g.part("Mount feet","box",RIM,(d*.32,d*.37,d*.27),p)
    disk(g,"Secondary housing",d,d*.50,focus,BLACK)
    disk(g,"Secondary reflector",d*.90,d*.035,offset(focus,(0,0,-1),d*.26),MIRROR)


def array_face(g,w,h,center):
    """Solar laminate normal to -Y. The panel centre lies in the XZ plane."""
    x,y,z=center
    thickness=min(w,h)*.026
    g.part("Array substrate","box","Array backsheet",(w,thickness,h),center)
    g.part("Solar strings","panel",SOLAR,(w*.973,h*.973,thickness*.15),
           (x,y-thickness*.51,z),aim_z((0,-1,0)))
    for sign in (-1,1):
        g.part("Array rails","box",RIM,(w,.98*thickness,.015*h),(x,y,z+sign*h*.494))
        g.part("Array rails","box",ALLOY,(w*.013,1.1*thickness,h),(x+sign*w*.495,y,z))
        g.rod("Array harness",(x,y+thickness*.58,z),(x+sign*w*.45,y+thickness*.58,z+h*.45),.43*thickness,TRIM)


WING_PARTS = ("Array substrate","Array rails","Array harness","Wing hinge")


def wings(g,root,span,chord,pivot,count,tracking=True):
    """Two opposed wings attached to the instrument bay at a common X spar."""
    neck=(span/2-root)*.10
    step=(span/2-root-neck)/count
    first=len(g.g["nodes"])
    g.hardware.update({name:{} for name in WING_PARTS})
    for sign in (-1,1):
        start=sign*(root+neck)
        g.rod("Deployment shaft",(sign*root*.89,0,pivot),(start,0,pivot),.104*chord,ALLOY)
        g.rod("Drive bearing",(sign*.95*root,0,pivot),(sign*(root+neck*.52),0,pivot),.23*chord,TRIM)
        for i in range(count):
            x=start+sign*step*i
            array_face(g,step*.987,chord,(x+sign*step*.5,0,pivot))
            for end in (-1,1):
                g.part("Wing hinge","box",ALLOY,(.041*step,.066*chord,.078*chord),
                       (x,0,pivot+end*.38*chord))
    # Flush just the moving hardware so static body parts stay out of the hinge.
    for name in WING_PARTS:
        for material,surface in g.hardware.pop(name).items():
            g.part(name,surface,material,(1,1,1))
    if tracking:
        for node in g.g["nodes"][first:]:
            if node["name"] in (*WING_PARTS,"Solar strings"):
                node["extras"]={"arrayPivotZ":pivot}
    g.inspection_camera("wing","Solar wing",(span/2-step*.5,0,pivot),(.25,-1,.28),.69*max(chord,step))


def shade(g,w,h,y,z,body,rows=3):
    """Fixed photovoltaic sunshade, reflective rear face and structural braces."""
    g.part("Sunshade thermal blanket","foil-box",SILVER,(w,w*.032,h),(0,y,z))
    for i in range(rows):
        array_face(g,.99*w,.99*h/rows,(0,y-.031*w,z+h*((i+.5)/rows-.5)))
    for sign in (-1,1):
        x=sign*w*.37
        g.rod("Shade rail",(x,y+.02*w,z-h*.48),(x,y+.02*w,z+h*.48),w*.021,ALLOY)
        for end in (-1,1):
            g.rod("Shade brace",(x,y+.02*w,z+end*h*.31),(sign*body*.27,-body*.79,z+end*h*.16),w*.023,ALLOY)
    g.inspection_camera("shade","Sunshade",(0,y,z),(.38,-1,.26),.66*max(w,h))


def radial_panels(g,r,z,count,up):
    """Fixed sector arrays on the spinning platform's Sun-facing deck."""
    for i in range(count):
        a=math.tau*i/count
        def point(radius,delta):
            return radial(a+delta*math.pi/count,r*radius,z)
        panel=Surface()
        points=[point(.31,-.92),point(.94,-.92),point(.94,.92),point(.31,.92)]
        if not up:
            points.reverse()
        panel.face(points,uvs=[(0,0),(1,0),(1,1),(0,1)])
        g.part("Sector array",panel,SOLAR,(1,1,1))
        g.rod("Cell interconnects",point(.31,1),point(.95,1),.009*r,TRIM)


def gaia(g):
    drum(g,"Deployable sunshield hub",3.32,.46,.015,GOLD,12)
    # Twelve folding frames with pleated silver infill. Discrete panel gaps
    # leave the struts visible on the warm side of the disc.
    for i in range(12):
        a = math.tau*i/12
        sheet = Surface()
        for k in range(8):
            u,v = k/8,(k+1)/8
            def fold(t,r):
                angle = a+math.tau*t/12
                return radial(angle,r,.025+.093*r/5+.038*math.cos(math.tau*4*t))
            points=[fold(u,1.55),fold(u,5),fold(v,5),fold(v,1.55)]
            uv=[(0,u),(1,u),(1,v),(0,v)]
            sheet.face(points,uvs=uv)
            sheet.face(points[::-1],uvs=uv[::-1])
        g.part("Pleated sunshield sector",sheet,SILVER,(1,1,1))
        tip=radial(a,5,.17)
        g.rod("Deployable spoke",radial(a,1.49,.11),tip,.07,RIM)
        g.rod("Shield perimeter",tip,radial(a+math.tau/12,5,.17),.042,ALLOY)
        g.rod("Stay cables",radial(a,1.55,.42),tip,.014,ALLOY)
        g.part("Mount feet","box",TRIM,(.31,.21,.065),radial(a,4.32,.176),
               (0,0,math.sin(a/2),math.cos(a/2)))
    radial_panels(g,5,-.018,12,False)
    drum(g,"Service module",3.36,.64,.48,GOLD,12)
    drum(g,"Thermal tent",3.12,1.83,1.72,DARK,24)
    disk(g,"Tent roof",3.13,.048,(0,0,2.65),SILVER_PLATE)
    ring(g,"Roof clamp",3.14,.052,(0,0,2.66))
    disk(g,"Central radiator",.98,.027,(0,0,2.686),WHITE, sides=12)
    for i in range(12):
        a=math.tau*i/12
        g.rod("Tent battens",radial(a,1.569,.81),radial(a,1.569,2.64),.029,TRIM)
        g.rod("Roof ribs",radial(a,.49,2.68),radial(a,1.54,2.68),.019,ALLOY)
    for a in (0,math.radians(106.5)):
        rotation=(0,0,math.sin(a/2),math.cos(a/2))
        for r,w,h,mat in [(1.54,1.13,.72,RIM),(1.59,1.05,.64,BLACK),(1.64,.87,.46,GLASS)]:
            g.part("Astrometric viewing port","box",mat,(.052,w,h),radial(a,r,1.79),rotation)
    g.inspection_camera("ports","Viewing ports",(0,0,1.68),(.78,1,.25),2.05)


def hipparcos(g):
    drum(g,"Spin platform",1.87,.76,-.27,DARK,6)
    g.part("Scanning payload enclosure","blanketed chassis",DARK,(1.52,1.43,1.09),(0,0,.63))
    aperture(g,"Scanning telescope",.71,(0,-.719,.74),(0,-1,0))
    for i in range(3):
        a=math.tau*i/3+math.pi/2
        turn=(0,0,math.sin(a/2),math.cos(a/2))
        g.rod("Wing root",radial(a,.77,-.11),radial(a,1.21,-.11),.088,RIM)
        for j in range(2):
            x=1.52+.83*j
            g.part("Fold-out array","box",ALLOY,(.815,1.06,.048),radial(a,x,-.11),turn)
            g.part("Solar strings","panel",SOLAR,(.79,1.03,.01),radial(a,x,-.087),turn)
            for side in (-1,1):
                def rail(r):
                    return offset(radial(a,r,-.075),radial(a+math.pi/2,1,0),side*.51)
                g.rod("Panel perimeter",rail(x-.41),rail(x+.41),.021,RIM)
        for j in range(2):
            g.part("Thermal control tile","box",WHITE,(.26,.45,.022),radial(a,.32+j*.32,1.18),turn)
    g.rod("Telemetry boom",(0,0,-.58),(0,0,-1.24),.08,ALLOY)
    g.part("Omnidirectional antenna","frustum",BLACK,(.39,.39,.48),(0,0,-1.38))
    g.inspection_camera("optics","Scanning optics",(0,-.71,.72),(.17,-1,.24),.69)


def euclid(g):
    bus(g,(3,2.85,1.05),0,SILVER)
    drum(g,"Korsch telescope baffle",1.85,2.43,1.72,SILVER,64,6)
    aperture(g,"Telescope entrance",1.79,(0,0,2.94),lens=BLACK)
    struts(g,.81,3.18,(0,0,3.24),.34)
    for s in (-1,1):
        g.part("Instrument radiator","foil-box",GOLD,(.44,.95,1.22),(s*1.12,-.24,1.12))
        g.rod("Optical bench",(.85*s,.37,1.67),(1.29*s,.71,.48),.075,ALLOY)
    shade(g,3.18,4.24,-1.55,1.37,1.04,4)
    g.inspection_camera("optics","Korsch optics",(0,0,3.06),(.32,.39,1),1.31)


def grazing_shells(g,center,d,sign,count):
    """Concentric entrances and radial vanes. Ring counts are illustrative."""
    x,y,z=center
    axis=(0,0,sign)
    disk(g,"Dark aperture",d,d*.033,center,BLACK)
    ring(g,"Mirror module rim",d*1.03,d*.15,offset(center,axis,d*.08),RIM)
    for i in range(count):
        ring(g,"Grazing incidence shell",d*(.93-.59*i/count),d*.119,
             offset(center,axis,d*.071),MIRROR if i%2==0 else ALLOY)
    for i in range(12):
        a=math.tau*i/12
        p=(x,y,z+sign*d*.138)
        g.rod("Mirror vanes",offset(p,radial(a,1,0),d*.13),offset(p,radial(a,1,0),d*.49),d*.012,ALLOY)
    disk(g,"Central obscuration",d*.29,d*.16,offset(center,axis,d*.08),BLACK)


def chandra(g):
    drum(g,"High-resolution mirror housing",1.65,1.84,3.89,SILVER,56,4)
    drum(g,"Optical bench",1.31,6.10,-.09,DARK,56,6)
    drum(g,"Science instrument module",1.65,2.47,-4.32,SILVER,16,4)
    drum(g,"Spacecraft equipment bay",2.08,.68,3.01,GOLD,8)
    grazing_shells(g,(0,0,4.83),1.55,1,4)
    disk(g,"Open forward cover",1.61,.09,(0,1.31,5.67),BLACK,(0,-.83,.55))
    for side in (-1,1):
        g.rod("Door hinge",(side*.29,.73,4.72),(side*.29,1.04,5.23),.086,RIM)
        g.rod("Bench cable tray",(side*.65,0,-3.43),(side*.65,0,2.81),.069,ALLOY)
        g.part("Instrument housing","foil-box",GOLD,(.44,.63,.78),(side*.72,0,-4.78))
    for i in range(8):
        a=math.tau*i/8
        g.part("Thruster nozzles","frustum",BLACK,(.21,.21,.25),radial(a,.87,2.59),sides=16)
    wings(g,1.02,19.5,1.38,3.02,3)
    g.inspection_camera("hrma","Mirror assembly",(0,0,4.86),(.4,-.49,1),1.47)


def xmm(g):
    drum(g,"Mirror platform",2.81,1.55,-2.61,SILVER,12)
    drum(g,"Long optical bench",2.19,5.28,.74,DARK,48,7)
    g.part("Focal plane module","blanketed chassis",GOLD,(2.77,2.42,.91),(0,0,3.69))
    for i in range(3):
        a=math.tau*i/3+math.pi/2
        grazing_shells(g,radial(a,.62,-3.405),.91,-1,9)
        disk(g,"Open mirror door",.94,.05,radial(a,1.61,-3.69),GOLD_PLATE,radial(a,-.66,-.75))
        g.rod("Mirror door hinge",radial(a,1.06,-3.41),radial(a,1.56,-3.67),.094,ALLOY)
        g.part("Camera electronics","foil-box",SILVER,(.64,.52,.27),radial(a,.72,4.21))
    for side in (-1,1):
        g.rod("Harness rail",(side*1.09,0,-1.89),(side*1.09,0,3.41),.07,RIM)
    wings(g,1.4,16.15,1.72,-2.54,3)
    g.inspection_camera("xray","Three mirror modules",(0,0,-3.47),(.16,-.38,-1),2.12)


def fermi(g):
    bus(g,(1.94,1.96,1.12),-.54)
    g.part("Large Area Telescope housing","box",WHITE,(1.91,1.91,.91),(0,0,.48))
    for i in range(4):
        for j in range(4):
            g.part("Anticoincidence shield tile","box",WHITE,(.46,.46,.038),((i-1.5)*.47,(j-1.5)*.47,.95))
    for i in range(4):
        a=i*math.pi/2
        turn=(0,0,math.sin(a/2),math.cos(a/2))
        g.part("Thermal radiator","box",SILVER_PLATE,(.058,1.85,.72),radial(a,.984,.50),turn)
        for j in (-1,0,1):
            b=a+j*.36
            n=radial(b,1,.48 if j else .12)
            disk(g,"Burst detector housing",.27,.23,radial(b,1.06,-.19),ALLOY,n,20)
            disk(g,"Scintillator window",.221,.019,offset(radial(b,1.06,-.19),unit(n),.12),BLACK,n,20)
    g.part("Communications dish","dish",WHITE,(.95,.95,.38),(0,0,-1.28),aim_z((0,0,-1)),32)
    wings(g,1,14.9,1.52,-.69,3)
    g.inspection_camera("lat","Detector housing",(0,0,.44),(.58,-1,.79),1.59)


def kepler(g):
    bus(g,(1.89,1.84,.86),-1.88,SILVER)
    drum(g,"Photometer assembly",2.14,3.39,.18,GOLD,64,4)
    aperture(g,"Photometer",1.85,(0,0,1.885),lens=BLACK)
    # The stray-light hood has a sloping mouth, high on the panel side.
    outer,inner=Surface(),Surface()
    for i in range(64):
        a,b=math.tau*i/64,math.tau*(i+1)/64
        p,q=radial(a,1.077,2.57-.33*math.sin(a)),radial(b,1.077,2.57-.33*math.sin(b))
        face=[radial(a,1.077,1.86),radial(b,1.077,1.86),q,p]
        outer.face(face,uvs=[(i/64,0),((i+1)/64,0),((i+1)/64,1),(i/64,1)])
        inner.face(face[::-1])
        g.rod("Hood trim",p,q,.031,TRIM)
    g.part("Angled sun hood",outer,GOLD,(1,1,1))
    g.part("Hood lining",inner,BLACK,(1,1,1))
    g.part("Thermal radiator","box",WHITE,(.98,.102,2.51),(0,1.07,.27))
    for sign in (-1,1):
        g.rod("Radiator rail",(sign*.47,1.10,-1),(sign*.47,1.1,1.55),.061,ALLOY)
    shade(g,2.14,3.73,-1.17,.21,1.09,4)
    g.inspection_camera("hood","Photometer hood",(0,0,2.26),(.3,.44,1),1.31)


def tess(g):
    bus(g,(1.06,1.04,.63),-.21,SILVER)
    g.part("Four-camera optical deck","box",BLACK,(1.24,.61,.19),(0,0,.20))
    # The four optical axes fan across the field. Each tube has a separate
    # flared entrance, black internal baffles and a recessed blue lens.
    for i in range(4):
        t=math.radians((i-1.5)*24)
        n=(math.sin(t),0,math.cos(t))
        p=((i-1.5)*.273,0,.266)
        disk(g,"Survey camera barrel",.237,.354,offset(p,n,.17),BLACK,n,32)
        ring(g,"Mount collar",.25,.039,offset(p,n,.08),ALLOY,n,32)
        aperture(g,"Camera "+str(i+1),.246,offset(p,n,.35),n)
        g.part("Camera sun baffle","open telescope cone",BLACK,(.374,.374,.218),offset(p,n,.501),aim_z(n),32)
        ring(g,"Baffle edge",.381,.011,offset(p,n,.61),ALLOY,n,32)
    g.part("High gain antenna","dish",WHITE,(.58,.58,.245),(0,-.591,-.205),aim_z((0,-1,0)),36)
    g.rod("Dish feed",(0,-.62,-.205),(0,-.77,-.205),.039,ALLOY)
    wings(g,.53,3.9,.74,-.15,2,tracking=False)
    g.inspection_camera("cameras","Four cameras",(0,0,.61),(.17,-.24,1),1.02)


def spitzer(g):
    drum(g,"Octagonal spacecraft bus",1.78,.72,-1.5,SILVER,8)
    drum(g,"Cryogenic telescope",1.59,2.57,.145,DARK,56,4)
    aperture(g,"Infrared telescope",1.54,(0,0,1.45),lens=BLACK)
    struts(g,.69,1.68,(0,0,1.72),.27)
    for sign in (-1,1):
        g.part("Radiator strip","box",SILVER_PLATE,(.067,.52,2.27),(sign*.79,0,.14))
        g.rod("Cryogenic line",(sign*.82,.19,-1.21),(sign*.82,.19,1.34),.038,RIM)
    disk(g,"High gain antenna",1.38,.096,(0,0,-1.89),WHITE,sides=40)
    shade(g,1.84,3.77,-1.02,-.02,.79)
    g.inspection_camera("optics","Cryogenic optics",(0,0,1.46),(.35,.29,1),1.09)


def wise(g):
    bus(g,(1.67,1.2,.77),-.55)
    drum(g,"Cryostat",1.24,1.47,.565,SILVER,48,5)
    aperture(g,"Survey telescope",1.08,(0,0,1.32),lens=BLACK)
    for i in range(6):
        a=math.tau*i/6
        g.rod("Cryostat supports",radial(a,.65,-.17),radial(a,.62,1.39),.028,ALLOY)
        g.part("Service valve","box",RIM,(.097,.11,.093),radial(a,.63,.27))
    g.part("Antenna","dish",WHITE,(.54,.54,.27),(0,.68,-.52),aim_z((0,1,.23)),32)
    shade(g,1.73,1.89,-.84,.22,.62,2)
    g.inspection_camera("cryostat","Cryostat",(0,0,.74),(.6,1,.78),1.14)


def spherex(g):
    bus(g,(1.15,1.22,.54),-.37,SILVER)
    # Three separate double-faced cones. Their bright outer skins wrap
    # around a dark radiatively cooled telescope and open truss.
    for k,d in enumerate((3.15,2.53,1.91)):
        lo,hi = -.05+.09*k,1.38+.126*k
        surface=Surface()
        for i in range(64):
            a,b = math.tau*i/64,math.tau*(i+1)/64
            face = [radial(a,d*.255,lo),radial(b,d*.255,lo),radial(b,d*.5,hi),radial(a,d*.5,hi)]
            uv = [(i/64,0),((i+1)/64,0),((i+1)/64,1),(i/64,1)]
            surface.face(face,uvs=uv)
            surface.face(face[::-1],uvs=uv[::-1])
            if i%8==0:
                g.rod("Shield ribs",face[0],face[3],.019,RIM)
        g.part("Photon shield "+str(k+1),surface,SILVER,(1,1,1))
        ring(g,"Photon shield lip",d+.012,.023,(0,0,hi),RIM,sides=64)
    drum(g,"Telescope housing",.67,1.09,1.05,DARK)
    aperture(g,"Infrared telescope",.59,(0,0,1.608))
    for i in range(6):
        a=i*math.tau/6
        g.rod("Cryogenic truss",radial(a,.58,-.14),radial(a+.51,.79,.02),.033,ALLOY)
        g.rod("Optics suspension",radial(a,.35,.6),radial(a,.63,1.19),.027,ALLOY)
    shade(g,1.62,1.88,-1.61,.31,.62,2)
    g.inspection_camera("cones","Nested shields",(0,0,1.22),(.24,.32,1),1.84)


def herschel(g):
    drum(g,"Spacecraft platform",2.74,1,-1.49,SILVER,8)
    drum(g,"Cryostat vessel",2.66,1.79,-.09,SILVER,56,5)
    for i in range(8):
        a=i*math.tau/8
        g.rod("Mirror support",radial(a,1.17,.73),radial(a,1.62,1.22),.072,ALLOY)
        g.rod("Cryostat supports",radial(a,1.35,-1.03),radial(a,1.35,.81),.044,RIM)
    g.part("Primary mirror","reflector shell",MIRROR,(3.5,3.5,.85),(0,0,1.11),sides=80)
    ring(g,"Mirror perimeter",3.52,.064,(0,0,1.26),ALLOY,sides=80)
    disk(g,"Central opening",.43,.053,(0,0,1.127),BLACK)
    struts(g,1.69,1.28,(0,0,3.26),.4)
    for i in range(3):
        a=math.tau*i/3
        g.rod("Tripod brace",radial(a+.22,1.66,1.28),radial(a,.16,3.26),.04,ALLOY)
    shade(g,3.25,5.63,-1.92,.62,4/3,4)
    g.inspection_camera("mirror","Primary mirror",(0,0,1.53),(.32,.22,1),2.16)


def planck(g):
    drum(g,"Octagonal service module",3.91,.83,-.65,SILVER,8)
    radial_panels(g,1.89,-1.084,12,False)
    for i,d in enumerate((3.67,3.36,3.11)):
        z=-.095+i*.266
        g.part("V-groove radiator "+str(i+1),"reflector shell",ALLOY if i<2 else "Graphite",
               (d,d,.69),(0,0,z),sides=48)
        ring(g,"Radiator edge",d,.022,(0,0,z+.127),RIM)
    # Partial, open-sided optical baffle behind the tilted reflectors.
    shade_wall=Surface()
    for i in range(42):
        a,b = (1.10+v*(math.tau-2.2)/42 for v in (i,i+1))
        face = [radial(a,1.49,.51),radial(b,1.49,.51),radial(b,1.49,1.97-.64*math.cos(b)),
                radial(a,1.49,1.97-.64*math.cos(a))]
        uv=[(i/42,0),((i+1)/42,0),((i+1)/42,1),(i/42,1)]
        shade_wall.face(face,uvs=uv)
        shade_wall.face(face[::-1],uvs=uv[::-1])
        g.rod("Hood trim",face[2],face[3],.028,RIM)
    g.part("Optical baffle",shade_wall,DARK,(1,1,1))
    g.part("Off-axis primary","reflector shell",MIRROR,(1.91,1.56,.61),(.33,0,1.41),aim_z((.58,0,.82)),56)
    g.part("Secondary mirror","reflector shell",MIRROR,(1.02,.94,.42),(-.49,0,2.32),aim_z((.76,0,-.66)),40)
    for y in (-.43,.43):
        g.rod("Reflector truss",(-.72,y,.47),(-.49,y,2.29),.063,ALLOY)
        g.rod("Mirror support",(1,y,.51),(.89,y,1.12),.059,ALLOY)
        g.rod("Mirror support",(.15,y,.51),(.54,y,1.30),.072,RIM)
        g.rod("Reflector truss",(-.72,y,.47),(.87,y,1.06),.048,ALLOY)
    for i in range(5):
        a=math.tau*i/5
        g.rod("Radiator pillars",radial(a,1.37,-.21),radial(a,1.37,.59),.048,RIM)
    disk(g,"Focal-plane housing",.56,.69,(-.55,0,.89),GOLD_PLATE)
    for i in range(8):
        horn=offset((-.55,0,1.31),radial(i*math.tau/8,1,0),.18)
        g.part("Receiver horn","frustum",TRIM,(.09,.09,.16),horn,sides=12)
    g.inspection_camera("reflectors","Off-axis optics",(0,0,1.75),(1,.36,.54),1.59)


SHAPES = {"gaia":gaia,"hipparcos":hipparcos,"euclid":euclid,"chandra":chandra,"xmm-newton":xmm,
          "fermi":fermi,"kepler":kepler,"tess":tess,"spitzer":spitzer,"wise":wise,
          "spherex":spherex,"herschel":herschel,"planck":planck}


def build(g,key):
    # Batch fixed hardware by finish. Keep instrument and articulated meshes
    # separate so close views can move the panels and cull fine details.
    details = {"Fasteners","Mirror vanes","Knife edges","Hood trim","Stay cables","Service valve",
               "Receiver horn","Tent battens","Cell interconnects","Cryogenic line","Shield ribs","Roof ribs"}
    fixed = {"Clamp rings","Equipment panels","Mount feet","Shade brace","Shade rail","Thermal control tile",
             "Secondary support","Panel perimeter","Shield perimeter","Grazing incidence shell","Thruster nozzles",
             "Anticoincidence shield tile","Burst detector housing","Scintillator window","Cryostat supports",
             "Array rails","Array substrate","Array harness","Mirror support","Radiator pillars"}
    g.hardware.update({name:{} for name in sorted(details|fixed)})
    SHAPES[key](g)
    g.flush_hardware()
    for node in g.g["nodes"]:
        if node["name"] in details or node["name"] in ("Array harness","Wing hinge"):
            node.setdefault("extras",{})["detail"]=True
