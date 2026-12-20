"""Illustrated Chinese LEO exteriors. +Z is the nominal nadir axis, X the array spar."""
import math

if __package__:
    from .build_orbit_models import Surface, aim_z, unit
    from .survey_telescopes import (ALLOY, BLACK, DARK, GOLD, RIM, SILVER, TRIM, WHITE, SOLAR,
                                    aperture, array_face, bus, disk, drum, offset, radial, ring, wings as deploy)
else:
    from build_orbit_models import Surface, aim_z, unit
    from survey_telescopes import (ALLOY, BLACK, DARK, GOLD, RIM, SILVER, TRIM, WHITE, SOLAR,
                                   aperture, array_face, bus, disk, drum, offset, radial, ring, wings as deploy)

ENAMEL = "Ceramic coating"


def wings(g,root,span,chord,pivot,count,tracking=True):
    deploy(g,root,span,chord,pivot,count,tracking)
    # Yokes follow the leaf around its spar. The drive bearing stays on the bus.
    neck=(span/2-root)*.10
    for sign in (-1,1):
        for edge in (-1,1):
            g.rod("Yoke brace",(sign*(root+neck*.28),0,pivot),
                  (sign*(root+neck*1.04),0,pivot+edge*.386*chord),chord*.035,RIM)
            if tracking:
                g.g["nodes"][-1]["extras"]={"arrayPivotZ":pivot}


def loom(g, vertices, gauge):
    for a,b in zip(vertices,vertices[1:]):
        g.rod("Cable bundle",a,b,gauge,BLACK)
        g.rod("Cable clamps",a,tuple(x+(y-x)*.18 for x,y in zip(a,b)),gauge*1.28,RIM)


def radiator(g, center, w, h, sign=-1):
    x,y,z = center
    g.part("Radiator surround","box",ALLOY,(w,.035*w,h),center)
    for i in range(5):
        g.part("Radiator slats","box",ENAMEL,(w*.91,.026*w,h*.177),
               (x,y+sign*w*.028,z+h*(i-2)*.19))
    for i in (-1,1):
        for j in (-1,1):
            disk(g,"Rivets",.031*w,.017*w,(x+i*w*.47,y+sign*w*.02,z+j*h*.43),RIM,(0,sign,0),12)


def dish(g, center, axis, d):
    n = unit(axis)
    g.part("Dish reflector","dish",WHITE,(d,d,.34*d),center,aim_z(n),36)
    g.rod("Feed stem",offset(center,n,-.09*d),offset(center,n,.32*d),.034*d,ALLOY)
    disk(g,"Feed cap",.126*d,.068*d,offset(center,n,.34*d),ALLOY,n,14)


def qianfan(g):
    # The short triangular root and four rectangular leaves form a single wing.
    # Keep the assembled envelope centred, including the cantilevered extension.
    x = -3.45
    g.part("Flat antenna deck","blanketed chassis",SILVER,(3.06,2.1,.21),(x,0,0))
    g.part("Earth-facing laminate","box",ENAMEL,(2.88,1.84,.04),(x,0,.12))
    for i in range(4):
        for j in range(3):
            g.part("Antenna tiles","box",WHITE,(.697,.59,.012),(x+(i-1.5)*.71,(j-1)*.603,.146))
    for side in (-1,1):
        for i in (-1,1):
            cx,cy = x+side*1.19,i*.88
            disk(g,"Edge terminal",.29,.27,(cx,cy,.197),TRIM,sides=24)
            ring(g,"Terminal rim",.304,.027,(cx,cy,.317),RIM)
            disk(g,"Terminal window",.21,.02,(cx,cy,.34),BLACK)
            g.part("Terminal foot","box",TRIM,(.366,.183,.061),(cx,cy*.88,.17))
        for j in range(6):
            disk(g,"Rivets",.032,.012,(x+side*.922,(j-2.5)*.315,.155),ALLOY,sides=10)
        g.part("Power module","foil-box",GOLD,(.55,.37,.18),(x+side*.62,-.36,-.18))
        g.rod("Edge rails",(x-1.26,side*1.032,0),(x+1.25,side*1.032,0),.045,ALLOY)
        for j in range(3):
            g.part("Deck latch","box",TRIM,(.11,.15,.06),(x+(j-1)*.71,side*.939,.164))
        loom(g,[(x+side*.6,-.31,-.25),(x+side*.58,.48,-.177),
                (x+side*.95,.72,-.15),(x+side*1.19,.87,-.097)],.042)
        g.part("Edge electronics","foil-box",GOLD,(.32,.159,.21),(x+side*.54,-1.075,0))
    for y in (-.46,.46):
        disk(g,"End housing",.31,.24,(x-1.54,y,0),ALLOY,(-1,0,0))
        disk(g,"End aperture",.241,.055,(x-1.68,y,0),BLACK,(-1,0,0))
    g.rod("Wing journal",(x+1.44,0,0),(-1.72,0,0),.14,ALLOY)
    start = len(g.g["nodes"])
    # The wing rotates around X. Its unrotated cell normal points along -Y.
    p = [(-1.77,0,0),(-.84,0,-1.26),(-.84,0,1.26)]
    root = Surface()
    root.face(p,uvs=[(0,.5),(1,0),(1,1)])
    g.part("Triangular root cells",root,SOLAR,(1,1,1))
    back = Surface()
    back.face(p[::-1])
    g.part("Triangular support",back,"Array backsheet",(1,1,1))
    for z in (-1.26,1.26):
        g.rod("Root brace",p[0],(-.84,0,z),.047,RIM)
    for i in range(4):
        array_face(g,1.424,2.52,(-.84+1.46*(i+.5),0,0))
        for end in (-1,1):
            g.rod("Folding hinge",(-.87+1.46*i,0,end*.92),(-.81+1.46*i,0,end*.92),.085,TRIM)
    for node in g.g["nodes"][start:]:
        node["extras"] = {"arrayPivotZ":0}
    g.inspection_camera("deck","Antenna deck",(x,0,0),(.18,-.39,1),2.01)
    g.inspection_camera("cells","Folding array",(1.24,0,0),(.18,-1,.26),2.21)


def gaofen(g):
    g.part("Thermal enclosure","blanketed chassis",GOLD,(2.05,2.03,2.08),(0,0,-.5))
    for s in (-1,1):
        radiator(g,(0,1.02*s,-.91),1.35,.66,s)
        for x in (-.78,.78):
            g.rod("Frame rails",(x,s*1.012,-1.48),(x,s*1.012,.49),.046,ALLOY)
        g.part("Instrument support","foil-box",GOLD,(.36,1.47,.87),(s*.72,0,.94))
        g.rod("Instrument support brace",(s*.89,-.81,.48),(s*.63,-.53,1.29),.065,ALLOY)
    g.part("Optical bench","blanketed chassis",GOLD,(1.39,1.73,.728),(0,0,.878))
    radiator(g,(0,-.872,.948),.68,.276)
    for s in (-1,1):
        n = (0,s*.21,1)
        camera=(0,s*.419,1.4)
        aperture(g,"Stereo imager",.66,camera,n)
        disk(g,"Camera barrel",.699,.28,offset(camera,unit(n),-.142),ALLOY,n)
        ring(g,"Camera harness",.72,.033,offset(camera,unit(n),-.058),TRIM,n)
        aperture(g,"Tracker",.169,(s*.65,-1.032,.227),(0,-1,.29))
        aperture(g,"Altimeter port",.17,(s*.67,0,1.395))
        g.part("Sensor head","box",ALLOY,(.272,.168,.153),(s*.65,-1.028,.194))
        g.part("Thermal seam","box",TRIM,(1.66,.033,.019),(0,1.03*s,-.192))
        g.part("Equipment cover","box",ALLOY,(.392,.073,.265),(s*.362,-1.039,.114))
        loom(g,[(s*.42,-1.066,.016),(s*.59,-1.112,-.119),(s*.765,-1.062,-.188),
                (s*.795,-1.067,-.555),(s*.79,-1.01,-.63)],.027)
        for j in range(7):
            disk(g,"Rivets",.038,.024,(s*.777,-1.038,j*.28-1.34),RIM,(0,-1,0),10)
    ring(g,"Launch adapter",1.22,.13,(0,0,-1.563))
    wings(g,1.02,8,1.93,-.27,4)
    g.inspection_camera("optics","Stereo cameras",(0,0,1.36),(.34,-.29,1),1.23)


def tanluozhe(g, small):
    if small:
        g.part("Thin satellite tray","blanketed chassis",SILVER,(.72,.85,.137))
        for i in range(6):
            g.part("Deck strips","box",ENAMEL if i%2 else ALLOY,(.068,.79,.017),((i-2.5)*.11,0,.07))
        for s in (-1,1):
            g.rod("Edge rails",(-.34,s*.408,.075),(.34,s*.408,.075),.018,TRIM)
        disk(g,"Central fitting",.095,.04,(0,0,.09),TRIM,sides=18)
        wings(g,.36,2.55,.65,0,4,tracking=False)
        return
    g.part("Primary platform","blanketed chassis",GOLD,(1.14,1.03,1.72),(0,0,-.106))
    g.part("Deck housing","box",ALLOY,(.853,.781,.16),(0,0,.79))
    g.part("White end panel","box",WHITE,(.776,.696,.105),(0,0,.923))
    radiator(g,(0,-.532,.33),.78,1.03)
    for side in (-1,1):
        disk(g,"Upper fitting",.163,.113,(.31*side,.52,-.47),TRIM,(0,1,0))
        g.rod("Boom",(.45*side,-.271,.67),(.45*side,-.271,1.09),.011,ALLOY)
    wings(g,.57,5,.69,-.34,3)


def tiangang(g):
    # In the illustration two dishes look forward and one faces aft.
    g.part("Navigation bus","blanketed chassis",GOLD,(.96,.96,1.69))
    radiator(g,(0,-.496,0),.683,1.21)
    for s in (-1,1):
        disk(g,"Terminal housing",.163,.38,(s*.314,.28,.92),TRIM)
        disk(g,"Terminal cover",.155,.045,(s*.314,.28,1.11),RIM)
        g.rod("Whip aerial",(s*.31,.21,-.83),(s*.31,.21,-1.36),.018,ALLOY)
    for sign,side in ((1,-1),(1,1),(-1,0)):
        p = (side*.27,-.391,sign*1.04)
        g.rod("Dish mount",(side*.26,-.16,sign*.78),p,.063,ALLOY)
        dish(g,p,(side*.4,-.84,sign),.41)
    wings(g,.48,6.8,.862,0,2)
    g.inspection_camera("antennas","Antenna deck",(0,0,.91),(.5,-.52,1),1.03)


def xiguang(g):
    bus(g,(1.08,1.0,.85),-1.04)
    drum(g,"Instrument barrel",.943,1.85,.3,SILVER,48,5)
    aperture(g,"Optical instrument",.875,(0,0,1.23))
    for s in (-1,1):
        g.rod("Equipment rail",(s*.463,0,-.74),(s*.463,0,1.17),.044,ALLOY)
    radiator(g,(0,-.47,.22),.41,1.29)
    wings(g,.54,7,.874,-.865,3)
    g.inspection_camera("optics","Instrument opening",(0,0,1.21),(.28,-.33,1),.79)


def capsule(g, crew):
    # Revolved shoulders, recessed ports and docking hardware are separate
    # surfaces so that the Sun can light the shell and the collars independently.
    if crew:
        drum(g,"Service section",2.76,2.85,-2.91,SILVER,48,8)
        disk(g,"Engine skirt",2.93,.38,(0,0,-4.43),ENAMEL)
        for i in range(4):
            disk(g,"Engine throat",.48,.093,radial(i*math.pi/2,.63,-4.61),BLACK)
        g.part("Return capsule","frustum","Graphite",(2.81,2.81,2.38),(0,0,-.31),sides=64)
        ring(g,"Heat shield flange",2.816,.128,(0,0,-1.439),BLACK)
        for i in range(3):
            a = math.pi*2*i/3-math.pi/2
            axis = radial(a,1,.25)
            disk(g,"Porthole rim",.53,.09,radial(a,1.062,-.066),ALLOY,axis)
            disk(g,"Window",.426,.085,radial(a,1.11,-.049),"Optical glass",axis)
        disk(g,"Transfer tunnel",1.48,.54,(0,0,1.08),ENAMEL)
        drum(g,"Orbital module",2.38,2.53,2.53,SILVER,48,4)
        for sign in (-1,1):
            radiator(g,(0,sign*1.18,2.48),1.1,1.35,sign)
        for i in range(8):
            a = i*math.pi/4
            disk(g,"Docking guides",.17,.317,radial(a,1.019,3.84),ALLOY,sides=16)
        disk(g,"Docking neck",1.55,.601,(0,0,4.052),ENAMEL)
        ring(g,"Docking collar",1.52,.295,(0,0,4.448))
        disk(g,"Hatch",1.345,.059,(0,0,4.46),BLACK)
        ring(g,"Hatch seal",1.27,.07,(0,0,4.51),ALLOY)
        disk(g,"Pressure hatch",1.146,.049,(0,0,4.53),RIM)
        ring(g,"Pressure seal",1.045,.027,(0,0,4.56),BLACK)
        for i in range(3):
            a=i*math.tau/3
            g.part("Docking petal","box",ALLOY,(.132,.361,.227),radial(a,.684,4.661),
                   (0,0,math.sin(a/2),math.cos(a/2)))
        for i in range(8):
            a=i*math.tau/8
            g.rod("Plumbing",radial(a,1.39,-4.33),radial(a,1.39,-3.42),.047,ALLOY)
            disk(g,"Attitude jets",.128,.134,radial(a,1.392,-3.415),BLACK,radial(a,1,0),16)
        for s in (-1,1):
            loom(g,[(s*.49,-1.034,3.52),(s*.732,-.993,3.29),
                    (s*.762,-.99,1.94),(s*.552,-1.084,1.67)],.055)
            g.rod("Grab rail",(s*.809,-.951,1.89),(s*.809,-.951,3.03),.044,TRIM)
        disk(g,"Orbital hatch",.861,.143,(1.152,0,2.53),ALLOY,(1,0,0))
        ring(g,"Hatch seal",.765,.056,(1.23,0,2.53),BLACK,(1,0,0))
        disk(g,"Porthole",.375,.053,(1.251,0,2.53),"Optical glass",(1,0,0))
        wings(g,1.375,17,1.98,-2.61,4)
        g.inspection_camera("docking","Docking collar",(0,0,4.35),(.42,-.49,1),1.49)
    else:
        drum(g,"Experiment module",1.62,1.36,-.455,SILVER,56,4)
        disk(g,"Pressurised shell",1.64,.981,(0,0,-.42),ENAMEL)
        for i in range(10):
            a = math.tau*i/10
            disk(g,"Access covers",.134,.039,radial(a,.821,-.669),ALLOY,radial(a,1,0),16)
            g.rod("Panel joins",radial(a+.27,.821,-.891),radial(a+.27,.821,.061),.016,ALLOY)
            disk(g,"Rivets",.026,.022,radial(a,.82,-.387),TRIM,radial(a,1,0),12)
        for z in (-.904,.063,.152):
            ring(g,"Trim bands",1.651,.039,(0,0,z),ALLOY)
        for i in range(24):
            a=math.tau*i/24
            g.part("Separation catch","box",RIM,(.047,.071,.116),radial(a,.83,.223),
                   (0,0,math.sin(a/2),math.cos(a/2)))
        ring(g,"Separation flange",1.658,.103,(0,0,.23))
        g.part("Return section","frustum",ENAMEL,(1.619,1.619,.758),(0,0,.64),sides=64)
        disk(g,"End cap",.946,.121,(0,0,1.069),ALLOY,sides=12)
        disk(g,"Heat shield",.871,.071,(0,0,1.15),BLACK,sides=12)
        wings(g,.81,6.1,.851,-.32,3)
        g.inspection_camera("capsule","Return section",(0,0,.631),(.22,-.79,.71),1.28)


def guowang(g):
    g.part("Broadband bus","blanketed chassis",SILVER,(1.18,1.01,2.81),(0,0,-.083))
    g.part("Communications deck","box",ALLOY,(1.19,.993,.095),(0,0,1.362))
    for x in (-.28,.28):
        for y in (-.222,.222):
            g.part("Antenna tiles","box",ENAMEL,(.527,.42,.053),(x,y,1.427))
            g.part("Antenna tiles","box","Ivory radome",(.485,.387,.014),(x,y,1.456))
    for s in (-1,1):
        radiator(g,(0,.516*s,.023),.81,1.61,s)
        g.part("Power module","foil-box",GOLD,(.79,.072,.32),(0,.528*s,-1.137))
        for i in (-1,1):
            g.rod("Edge rails",(.465*i,s*.503,-1.437),(.465*i,s*.503,1.3),.026,RIM)
    ring(g,"Launch ring",.88,.081,(0,0,-1.49))
    wings(g,.594,10,1.432,-.532,3)
    g.inspection_camera("array","Communications deck",(0,0,1.41),(.27,-.68,1),.94)


def platform(g, key):
    # No reliable public payload photographs. Keep the Earth-facing deck closed.
    large = key == "yaogan-50"
    length, w, span = {"yaogan-50": (4,2,10), "yaogan-small": (1.5,1,5),
                       "shijian-24": (2,1.4,6.8)}[key]
    if key == "shijian-24":
        drum(g,"Faceted platform",w,length*.91,0,SILVER,8,4)
        disk(g,"Closed deck",w*.92,length*.079,(0,0,length*.49),ENAMEL,sides=8)
    else:
        bus(g,(w,w*.91,length*.33),-length*.309,finish=SILVER)
        g.part("Enclosed module","blanketed chassis",DARK if large else GOLD,
               (w*.945,w*.88,length*.615),(0,0,length*.158))
        for s in (-1,1):
            radiator(g,(0,w*.444*s,.14*length),w*.592,length*.39,s)
        g.part("Closed deck","box",ALLOY,(w*.884,w*.835,.042*length),(0,0,.48*length))
    wings(g,.5*w,span,w*.788,-.244*length,3 if large else 2)


def spacecraft(g):
    key = g.profile["appearance"]["exterior"]
    g.profile["appearance"]["previewDirection"] = (.45,-1,.72)
    # Small untextured fittings share buffers. Keep moving laminates separate.
    details = {"Rivets","Fasteners","Knife edges","Feed stem","Docking guides","Boom",
               "Cable clamps","Cable bundle","Attitude jets","Plumbing","Panel joins","Separation catch"}
    fixed = {"Clamp rings","Equipment panels","Radiator slats","Edge rails","Deck strips",
             "Antenna tiles","Thruster nozzles","Access covers","Engine throat"}
    g.hardware.update({part:{} for part in sorted(details | fixed)})
    if key == "qianfan-17":
        g.profile["appearance"]["previewDirection"] = (-.45,-.83,.98)
        qianfan(g)
    elif key == "gaofen-7":
        gaofen(g)
    elif key in ("tanluozhe-1a","tanluozhe-1b"):
        tanluozhe(g,key.endswith("b"))
    elif key == "tiangang-01":
        tiangang(g)
    elif key == "xiguang-4":
        xiguang(g)
    elif key in ("shenzhou","haidian-1"):
        capsule(g,key=="shenzhou")
    elif key == "guowang":
        guowang(g)
    else:
        platform(g,key)
    g.flush_hardware()
    for node in g.g["nodes"]:
        if node["name"] in details | {"Array harness","Wing hinge"}:
            node.setdefault("extras",{})["detail"] = True
