"""Space Logistics MEV flight exterior. +Z is the client-facing docking deck."""
import math

if __package__:
    from .geo_geometry import solar_wings
else:
    from geo_geometry import solar_wings


def docking_deck(g, deck):
    silver, dark = "Structural alloy", "Graphite MLI"
    g.part("Docking face blanket", "blanketed chassis", dark, (2.34, 2.34, .12), (0, 0, deck-.025))
    g.part("Capture mechanism recess", "thin annulus", "Graphite", (1.48, 1.48, .05), (0, 0, deck+.022), sides=56)
    g.part("Capture mechanism collar", "thin annulus", silver, (1.44, 1.44, .15), (0, 0, deck+.10), sides=64)
    g.part("Docking ring face", "thin annulus", "Ceramic coating", (1.42,1.42,.019), (0,0,deck+.178), sides=64)
    for k in range(18):
        angle = k*math.tau/18
        g.part("Collar fastener", "cylinder", "Graphite", (.034,.034,.018),
               (.682*math.cos(angle),.682*math.sin(angle),deck+.19), sides=6)
    g.part("Probe actuator bellows", "frustum", "Thermal blanket", (.52, .52, .32), (0, 0, deck+.24))
    for i in range(6):
        g.part("Actuator rib", "annulus", silver, (.46-i*.023, .46-i*.023, .020), (0, 0, deck+.12+i*.045))
    g.part("Capture probe shaft", "cylinder", silver, (.128, .128, .59), (0, 0, deck+.64))
    g.part("Capture probe head", "nose", "Gold thermal foil", (.20, .20, .19), (0, 0, deck+.99), sides=32)
    g.part("Capture probe ferrule","thin annulus","Graphite",(.21,.21,.048),(0,0,deck+.909))

    # A tripod bears on the client's launch ring. Only the probe enters the
    # nozzle. The empty node is the bearing plane for a composed pair in metres.
    contact = deck+.66
    for i in range(3):
        angle = i*math.tau/3 + math.pi
        x, y = math.cos(angle), math.sin(angle)
        foot = (.715*x, .715*y, contact-.038)
        turn = (0,0,math.sin(angle/2),math.cos(angle/2))
        g.part("Leg hinge cassette","box","Graphite",(.30,.42,.17),(1.01*x,1.01*y,deck+.115),turn)
        g.rod("Docking hinge", (1.02*x-.24*y,1.02*y+.24*x,deck+.195),
              (1.02*x+.24*y,1.02*y-.24*x,deck+.195),.08,silver)
        for side in (-1, 1):
            g.rod("Docking leg brace", (1.02*x-side*.17*y,1.02*y+side*.17*x,deck+.195), foot,.082,silver)
        g.part("Foot bearing","cylinder","Graphite",(.208,.208,.08),(*foot[:2],contact-.10),sides=24)
        g.part("Docking contact pad", "cylinder", "Ceramic coating", (.224,.224,.076), foot, sides=32)
    g.g["nodes"].append({"name": "MEV docking plane", "translation": [0,0,contact]})

    # Match the paired square housings flanking the collar in the MEV-1
    # integration photograph. Spectral assignments to apertures are estimates.
    for side in (-1, 1):
        g.part("Sensor bench", "box", silver, (.74,.39,.09), (0,side*.968,deck+.075))
        g.part("Sensor bench tile", "box","Graphite",(.72,.37,.016),(0,side*.968,deck+.126))
        for i,(x,y,bore) in enumerate(((-.146,.958,.207),(.146,.958,.207),(.983,.263,.152),(.983,.518,.129))):
            y *= side
            width = bore*1.22
            g.part("Camera jacket","box","Ceramic coating" if i<2 else silver,
                   (width,width,.147 if i<2 else .242),(x,y,deck+(.205 if i<2 else .155)))
            g.part("IR camera baffle" if i<2 else "Visible camera baffle", "thin annulus", "Graphite",
                   (bore,bore,.062), (x,y,deck+.304), sides=28)
            g.part("Camera objective", "cylinder", "Optical coating", (bore*.93,bore*.93,.018), (x,y,deck+.293))
        g.part("Docking camera", "box", silver, (.18,.18,.16), (side*.26,side*.26,deck+.15))
        g.part("Docking camera objective", "cylinder", "Optical coating", (.133,.133,.046), (side*.26,side*.26,deck+.247))
        g.part("Deck illumination panel","box","Equipment panels",(.195,.139,.042),
               (side*.26,-side*.26,deck+.094),(0,0,.38268343,.92387953))
        g.rod("Bench wiring",(.31,side*1.088,deck+.10),(.87,side*1.09,deck+.084),.033,"Graphite")
    g.part("Scanning lidar housing", "box", "Equipment panels", (.35,.255,.24), (.99,0,deck+.149))
    g.part("Lidar window", "box", "Optical coating", (.233,.174,.014), (.99,0,deck+.275))


def spacecraft(g, spec, length, width, span):
    silver, dark = "Aluminized MLI", "Graphite MLI"
    depth, height = spec["busDepth"], length*.64
    deck = height/2
    g.part("Service bus", "blanketed chassis", silver, (width, depth, height), (0,0,0))
    for side in (-1, 1):
        for z, fraction in ((-.25,.455), (.245,.485)):
            g.part("Side blanket bay", "foil-box", dark, (width*.83,.055,height*fraction),
                   (0,side*depth*.502,z*height))
            g.part("Radiator panel", "box", "Graphite", (.045,depth*.79,height*fraction),
                   (side*(width/2+.022),0,z*height))
            for end in (-1,1):
                g.part("Radiator edge", "box", "Equipment panels", (.061,.049,height*fraction),
                       (side*(width/2+.023),end*depth*.39,z*height))
                for y in (-.32,.32):
                    g.part("Frame fastener","box","Panel edge tape",(.063,.075,.077),
                           (side*(width/2+.035),depth*y,height*(z+end*.198)))
            for y in (-.27,-.09,.09,.27):
                g.part("Radiator tile seam", "box", "Structural alloy", (.006,.012,height*fraction),
                       (side*(width/2+.048),depth*y,z*height))
        for x in (-.43,.43):
            g.rod("Blanket edge rail", (x*width,side*depth*.515,-deck+.035),
                  (x*width,side*depth*.515,deck-.035), .039)
        for z in (-.37, .37):
            g.part("Equipment access panel", "foil-box", silver, (.64,.075,.49),
                   (side*.45,side*depth*.507,z*height))

        # Two diagonal booms at the aft rim and a distinct smaller terminal on
        # a side mast are visible in the ILS and SpaceLogistics artwork.
        pivot = (side*.12, side*depth*.49, -deck+.15)
        elbow = (side*.17, side*2.32, -1.98)
        head = (side*.22, side*3.23, -2.38)
        g.part("Propulsion boom pivot", "box", "Structural alloy", (.28,.25,.32), pivot)
        for dx in (-.061,.061):
            g.rod("Propulsion boom", (pivot[0]+dx,*pivot[1:]), (elbow[0]+dx,*elbow[1:]), .047)
        g.rod("Boom knuckle", (elbow[0]-.12,*elbow[1:]),(elbow[0]+.12,*elbow[1:]),.142)
        g.rod("Thruster arm", elbow, head, .081)
        g.part("Thruster assembly", "foil-box", silver, (.50,.35,.23), head)
        for offset in (-.118,.118):
            pos = (head[0]+offset,head[1])
            g.part("Thruster exit","thin annulus","Structural alloy",(.196,.196,.08),(*pos,head[2]-.15))
            g.part("Discharge face","cylinder","Graphite",(.178,.178,.02),(*pos,head[2]-.135))
        for x in (-.93,.93):
            g.part("Corner thruster block", "box", "Graphite", (.23,.21,.18), (x,side*.93,-deck-.035))
            g.part("Corner thruster nozzle", "frustum", "Structural alloy", (.13,.13,.18), (x,side*.93,-deck-.203))
        for end in (-1,1):
            g.part("Yoke anchor", "box", "Panel edge tape", (.072,.104,.175),
                   (side*(width/2+.08),end*.67,.05))
        g.part("Drive rail","box","Structural alloy",(.074,1.92,.10),(side*(width/2+.037),0,0))
    mast=(.08,3.38,.18)
    g.part("Mast hinge", "box","Structural alloy",(.18,.20,.26),(.07,1.26,.65))
    g.rod("Antenna mast",(.07,1.26,.65),mast,.054)
    g.part("Mast terminal","box","Graphite",(.215,.091,.223),mast)
    g.part("Mast aperture","box","Ceramic coating",(.162,.014,.162),(mast[0],mast[1]+.048,mast[2]))
    g.part("Aft deck blanket", "blanketed chassis", dark, (width*.94,depth*.94,.09), (0,0,-deck))
    g.part("Launch adapter ring", "thin annulus", "Structural alloy", (1.87,1.87,.26), (0,0,-deck-.16), sides=64)
    g.part("Adapter flange","thin annulus","Panel edge tape",(1.91,1.91,.037),(0,0,-deck-.29),sides=64)
    g.part("Aft recess","cylinder","Graphite",(1.74,1.74,.019),(0,0,-deck-.051),sides=64)
    g.part("Inner ring","thin annulus","Silver thermal panel",(1.49,1.49,.105),(0,0,-deck-.11),sides=56)
    docking_deck(g, deck)

    chord = 1.95
    rows = spec["wingRows"]
    pitch = solar_wings(g, width, span, chord, rows, cell_material="MEV cell strings",
                        open_frame=spec["body"] == "mev-2")
    for side in (-1,1):
        g.part("Solar array tip rail","box","Structural alloy",(.018,chord*.99,.053),
               (side*(span-.018)/2,0,0))
        for station in range(len(rows)):
            x = side*(span/2-(station+.5)*pitch)
            g.part("Panel centre insert","box","Graphite",(.145,.156,.019),(x,0,.037))
            for dx in (-.27*pitch,.27*pitch):
                for y in (-.48,.48):
                    g.part("Panel hold-down insert", "box", "Graphite", (.083,.088,.018), (x+dx,y,.037))
        for station in range(1,len(rows)):
            x = side*(span/2-station*pitch)
            for y in (-.70,.70):
                g.rod("Array hinge barrel", (x,y-.085,0), (x,y+.085,0), .061)
    g.inspection_camera("docking","Docking face",(0,0,deck+.33),(.29,.1,1),1.79)
    g.inspection_camera("aft","Aft equipment",(0,0,-deck),(.47,.36,-1),3.8)
