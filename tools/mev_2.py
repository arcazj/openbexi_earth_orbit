"""Second flight exterior. The common MEV bus carries the imaging benches,
tripod and probe. Reconstruct smaller fittings at illustration-level fidelity.
"""
import math

if __package__:
    from .mev import spacecraft as common_bus
else:
    from mev import spacecraft as common_bus


def spacecraft(g, spec, length, width, span):
    common_bus(g, spec, length, width, span)
    deck = .32*length
    alloy, black, tape = "Structural alloy", "Graphite", "Panel edge tape"
    g.hardware.update({name:{} for name in (
        "Aft ring bolt", "Yoke power lead", "Thruster carrier clamp", "Boom feed",
        "Camera sunshade", "Optics rim", "Thermal panel spine", "Radiator bond",
        "Camera lens", "Shaft strain relief", "Hinge knuckle", "Rear junction housing",
        "Photovoltaic return lead", "Array edge strap", "Adapter cleat", "Aft harness")})

    # Aft face, viewed from the servicer end of the docked stack.
    for k in range(32):
        a = k * math.tau/32
        x, y = math.cos(a), math.sin(a)
        g.part("Aft ring bolt", "cylinder", black, (.036,.036,.027), (.923*x,.923*y,-deck-.319), sides=6)
        if k % 4 == 0:
            g.rod("Adapter cleat", (.935*x,.935*y,-deck-.215), (1.09*x,1.09*y,-deck-.036), .066)
    g.part("Aft thermal closure", "blanketed chassis", "Graphite MLI",
           (.98,.98,.04),(0,0,-deck-.073))
    for sign in (-1,1):
        g.part("Aft equipment bay", "foil-box", "Aluminized MLI",
               (.342,.65,.068),(.232*sign,0,-deck-.112))
        for j in (-1,0,1):
            g.part("Service socket bezel", "thin annulus", alloy, (.119,.119,.025),
                   (.232*sign,.19*j,-deck-.157),sides=24)
            g.part("Service socket recess", "cylinder", black, (.112,.112,.019),
                   (.232*sign,.19*j,-deck-.15),sides=20)
        g.rod("Aft harness", (.394*sign,-.23,-deck-.129), (.615*sign,-.064,-deck-.113),.044,tape)
        g.rod("Aft harness", (.615*sign,-.064,-deck-.113), (.615*sign,.238,-deck-.084),.044,tape)
        # Flanged lens barrels and shades on the two outboard imager benches.
        for x,y,d in ((-.146,.958,.207),(.146,.958,.207),(.983,.263,.152),(.983,.518,.129)):
            g.part("Optics rim","thin annulus",alloy,(d*1.04,d*1.04,.022),(x,y*sign,deck+.333),sides=32)
            g.part("Camera sunshade","thin annulus",black,(d*.94,d*.94,.043),(x,y*sign,deck+.330),sides=32)
            g.part("Camera lens","cylinder","Optical coating",(d*.74,d*.74,.011),(x,y*sign,deck+.308),sides=32)
        # Dark thermal panels edged with metal strips on each array-drive face.
        for z,h in ((-.25,.455),(.245,.485)):
            for i in range(-4,5):
                g.part("Radiator bond", "box", "Equipment panels", (.007,.008,h*2*deck),
                       (sign*(width/2+.049), .213*i, 2*z*deck))
            for i in (-1,1):
                g.part("Thermal panel spine", "box", alloy, (.013,1.93,.013),
                       (sign*(width/2+.049),0,2*z*deck+i*h*deck*.29))
        for side in (-1,1):
            g.rod("Yoke power lead",(1.275*sign,.11*side,.041),(2.815*sign,.735*side,.044),.025,tape)
            g.rod("Shaft strain relief",(1.31*sign,.11*side,.041),(1.46*sign,.17*side,.041),.042,black)
        # Follow the two bends in each articulated propulsion boom.
        a, b, c = (sign*.12,sign*1.225,-deck+.15), (sign*.17,sign*2.32,-1.98), (sign*.22,sign*3.23,-2.38)
        for x in (-.044,.044):
            for start,end in ((a,b),(b,c)):
                g.rod("Boom feed",(start[0]+x,start[1],start[2]+.037),
                      (end[0]+x,end[1],end[2]+.037),.021,tape)
        for x in (-.106,.106):
            g.part("Thruster carrier clamp","box",alloy,(.035,.34,.033),(c[0]+x,c[1],c[2]+.112))
            g.part("Hinge knuckle","box",black,(.05,.19,.18),(b[0]+x,b[1],b[2]))
        # Retain the five-section wing and give the backplane its own wiring.
        root = width/2 + min((span-width)*.095,width*.63)
        pitch = (span/2-root)/len(spec["wingRows"])
        for k in range(len(spec["wingRows"])):
            x = sign*(root+pitch*(k+.5))
            g.part("Rear junction housing","box",black,(.16,.24,.041),(x,-.66,-.052))
            for edge in (-1,1):
                g.rod("Photovoltaic return lead",(x,-.66,-.064),(x+edge*pitch*.49,-.66,-.042),.025,alloy)
                g.part("Array edge strap","box",alloy,(pitch*.976,.018,.049),(x,edge*.964,0))
    g.inspection_camera("boom","Propulsion boom",(.22,2.6,-2.18),(.86,.58,-.43),1.31)
    g.inspection_camera("imagers","Imager bench",(0,.955,deck+.256),(.12,.4,1),.56)
