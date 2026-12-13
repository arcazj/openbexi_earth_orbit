"""Deployed Astra 3B exterior. X is the solar axle and +Z faces Earth."""
import math

if __package__:
    from .geo_geometry import solar_wings, tilt_x
else:
    from geo_geometry import solar_wings, tilt_x


# Estimated from two views. Centres are vertices of the dishes, not rim centres.
# Each row specifies (centre, wall hinge X/Z, aperture width/height, X/Y tilts).
REFLECTORS = (
    (( 1.24,-2.83,-.85), ( .91,-1.61), (1.96,1.86), (  5, -4)),
    ((-1.02,-2.97,-.58), (-.82,-1.37), (2.24,2.12), ( 12,  3)),
    (( 1.16, 3.04,-.19), ( .86,-1.10), (1.88,1.81), (  7, -8)),
    ((-1.04, 3.21,-.08), (-.81, -.92), (2.03,1.94), (-11,  5)),
)


def reflector(g, center, hinge, aperture, tilts, depth):
    hinge_x, hinge_z = hinge
    side = math.copysign(1, center[1])
    hinge_y = side * depth / 2
    diameter, breadth = aperture
    a, b = map(math.radians, tilts)
    ca, sa, cb, sb = math.cos(a), math.sin(a), math.cos(b), math.sin(b)

    def orientation(angle):
        x,w = math.sin(angle/2),math.cos(angle/2)
        y,v = math.sin(b/2),math.cos(b/2)
        return (v*x,y*w,-y*x,v*w)  # Ry(b) Rx(angle)

    rotation = orientation(a)

    def on_dish(dx, dy, dz):
        dz1 = dy*sa+dz*ca
        return center[0]+dx*cb+dz1*sb, center[1]+dy*ca-dz*sa, center[2]-dx*sb+dz1*cb

    g.part("Aft reflector hinge", "box", "Thermal blanket", (.43,.18,.22), (hinge_x,hinge_y,hinge_z))
    g.rod("Hinge pin", (hinge_x-.25,hinge_y,hinge_z), (hinge_x+.25,hinge_y,hinge_z), .09)
    hub = on_dish(0, 0, -.053*diameter)
    g.part("Reflector hub", "cylinder", "Structural alloy", (.22,.22,.062*diameter), hub, rotation)
    for dx in (-.18, .18):
        g.rod("Reflector deployment arm", (hinge_x+dx,hinge_y,hinge_z), hub, .058)
    g.part("Main reflector", "reflector shell", "Ceramic coating",
           (diameter,breadth,.50*diameter), center, rotation, sides=64)
    g.part("Rolled reflector lip", "thin annulus", "Reflector edge",
           (diameter*1.006,breadth*1.006,.023*diameter), on_dish(0,0,.089*diameter), rotation, sides=64)
    for spoke in range(6):
        azimuth = spoke * math.tau / 6
        previous = hub
        for radius in (.22, .43):
            back = on_dish(radius*diameter*math.cos(azimuth), radius*breadth*math.sin(azimuth),
                           (.8*radius**2-.045)*.50*diameter-.008)
            g.rod("Reflector back rib", previous, back, .031, "Structural alloy")
            previous = back
    # Route the support around the inner rim, including at high cant.
    foot = (hinge_x,hinge_y,center[2]+.47)
    feed = on_dish(0, -side*breadth*.405, diameter*.36)
    elbow = on_dish(0, -side*breadth*.53, diameter*.33)
    g.part("Feed mounting plate","box","Structural alloy",(.31,.21,.34),foot)
    g.rod("Offset feed arm",foot,elbow,.062,"Gold thermal foil")
    g.rod("Feed elbow",elbow,feed,.073)
    feed_rotation = orientation(a + side*math.atan2(breadth*.405, diameter*.36))
    g.part("Offset feed horn", "frustum", "Gold thermal foil", (.16,.16,.21), feed,feed_rotation)
    opening = tuple(v+(c-v)*.106/math.dist(feed,center) for v,c in zip(feed,center))
    g.part("Feed throat","cylinder","Graphite",(.125,.125,.009),opening,feed_rotation)


def wings(g, width, span, rows):
    chord = 3.05
    pitch = solar_wings(g, width, span, chord, rows, cell_material="ASTRA cell strings")
    # A rectangular flap projects from the penultimate station in the launch
    # kit. The other tip is cropped, so its flap is modeled by symmetry.
    angle, flap_depth = math.radians(-43), chord * .82
    for side in (-1, 1):
        flap_x = side * (span/2 - 1.5*pitch)
        g.part("Outboard array flap", "box", "Reference blue", (.91*pitch,flap_depth,.035),
               (flap_x, chord/2 + flap_depth*math.cos(angle)/2, flap_depth*math.sin(angle)/2), tilt_x(angle))
        g.part("Flap laminate", "foil-box", "ASTRA cell strings", (.89*pitch,flap_depth*.985,.004),
               (flap_x, chord/2+flap_depth*math.cos(angle)/2-.019*math.sin(angle),
                flap_depth*math.sin(angle)/2+.019*math.cos(angle)), tilt_x(angle))
        for offset in (-.31, .31):
            x = flap_x + pitch*offset
            g.rod("Flap hinge", (x-.12,chord/2,0), (x+.12,chord/2,0), .065)
        for station in range(1, len(rows)):
            x = side * (span/2 - station*pitch)
            for offset in (-.33, .33):
                y = chord * offset
                g.rod("Solar panel hinge", (x,y-.095,0), (x,y+.095,0), .085)
        g.part("Solar array tip rail", "box", "Structural alloy", (.026,chord*.99,.052),
               (side*(span-.026)/2,0,0))


def spacecraft(g, spec, height, width, span):
    depth = spec["busDepth"]
    gold = "Amber MLI"
    for name, fraction, z in (("Service module blanket",.35,-.325), ("Payload module blanket",.65,.175)):
        g.part(name, "blanketed chassis", gold, (width*.84,depth*.93,fraction*height), (0,0,z*height))
    g.part("Module joint", "blanketed chassis", "Structural alloy", (width*.85,depth*.956,.065), (0,0,-.15*height))
    for side in (-1, 1):
        # Breaks in the blankets expose mounting rails and recessed equipment
        # between the service bay and the taller payload bay in the artwork.
        for x, z, w, h in ((-.20,-.31,.33,.31), (.17,-.34,.36,.25), (-.16,.025,.42,.27),
                           (.21,.05,.26,.21), (-.22,.345,.29,.26), (.13,.322,.39,.30)):
            turn = (0, 1, 0, 0) if x < 0 else None
            g.part("Blanket panel", "foil-box", gold, (width*w,depth*.047,height*h),
                   (x*width,side*depth*.472,z*height), turn)
        for z in (-.15, .187):
            g.part("Equipment bay recess", "box", "Graphite", (width*.69,depth*.020,.12),
                   (0,side*depth*.469,z*height))
            for x in (-.24, .05, .25):
                g.part("Blanket retaining clip", "box", "Gold thermal foil", (.075,.084,.135),
                       (x*width,side*depth*.482,z*height))
        # The bowed silver side panels meet at the solar drive. The outer
        # crowns, foil jackets and deck edges fit inside the published body box.
        side_rotation = (.5, side*.5, side*.5, .5)
        for z in (-.249, .249):
            g.part("Curved silver side panel", "bowed panel", "Silver thermal panel",
                   (depth*.988,height*.482,width*.165), (side*width*.4175,0,z*height), side_rotation, sides=20)
            for y in (-.36, .36):
                g.part("Silver panel edge clip", "box", "Structural alloy", (.060,.085,.11),
                       (side*width*.458,y*depth,(z + math.copysign(.208,z))*height))
            for y in (-.49,.49):
                g.part("Radiator edge","box","Structural alloy",(.044,.046,height*.478),
                       (side*width*.418,y*depth,z*height))
            for v in (-.31,0,.31):
                # Narrow seams follow the actual curved sheet.
                xp = side*width*(.4175+.165*(.5-2*v*v))
                g.part("Radiator edge","box","Equipment panels",(.011,.011,height*.478),
                       (xp,v*depth*.988,z*height))
        for x in (-.338,.338):
            g.rod("Harness",(width*x,side*1.585,-1.89),(width*x,side*1.585,1.89),.034,"Graphite")
            for z in (-1.76,-.52,.72,1.65):
                g.part("Sheath clamp","box","Gold thermal foil",(.088,.089,.043),
                       (width*x,side*1.565,z))
        g.rod("Solar drive bearing", (side*(width/2-.085),0,0), (side*(width/2+.08),0,0), .39)
    g.part("Earth-facing deck", "blanketed chassis", gold, (width*.85,depth,.052), (0,0,height/2-.026))
    g.part("Aft deck", "box", "Graphite", (width*.92,depth*.965,.056), (0,0,-height/2+.028))
    g.part("Launch adapter ring", "annulus", "Structural alloy", (1.60,1.60,.16), (0,0,-height/2-.075), sides=48)
    g.part("Engine nozzle", "frustum", "Thermal blanket", (.45,.45,.33), (0,0,-height/2-.14))
    g.part("Nozzle exit", "cylinder", "Graphite", (.402,.402,.015), (0,0,-height/2-.306))

    # A smaller white aperture and wrapped equipment are visible at the end of
    # the bus in both illustrations, separately from the four side reflectors.
    deck = height / 2
    g.part("Deck equipment housing", "blanketed chassis", gold, (.91,.75,.36), (.38,-.28,deck+.17))
    # The fifth aperture projects on opposite sides of the centreline in the
    # two oblique views. Place it near the -Y edge, clear of the shroud.
    angle = math.radians(16)
    center = (-.48,-1.05,deck+.26)
    def on_axis(offset):
        x,y,z = center
        return x, y-offset*math.sin(angle), z+offset*math.cos(angle)
    mount = on_axis(-.15)
    g.part("Deck aperture mount", "cylinder", "Thermal blanket", (.20,.20,.29), mount, tilt_x(angle))
    g.part("Deck aperture", "reflector shell", "White reflector coating", (.92,.78,.29),
           center, tilt_x(angle), sides=40)
    for x in (.09, .60):
        g.rod("Deck equipment brace", (x,-.49,deck+.30), (.35,-.58,deck+.76), .047, "Gold thermal foil")
    g.part("Deck equipment head", "cylinder", "Thermal blanket", (.23,.23,.18), (.35,-.58,deck+.76))

    g.part("Deck reflector rim", "thin annulus", "Reflector edge", (.925,.785,.015),
           on_axis(.052), tilt_x(angle), sides=40)
    # The small dark detail in the white aperture and the adjacent wrapped head
    # are distinguishable in the launch image. Their functions are uncertain.
    for x in (-.72,-.24):
        g.rod("Aperture brace",(x,-.63,deck+.01),(-.48,-.89,deck+.58),.028)
    g.part("Deck aperture termination","cylinder","Graphite",(.087,.087,.09),(-.48,-.89,deck+.58))
    g.part("Instrument shroud","foil-box",gold,(.42,.31,.63),(-.59,.28,deck+.32))
    g.part("Instrument aperture","cylinder","Optical coating",(.18,.18,.04),(-.59,.28,deck+.65))
    for side in (-1,1):
        g.part("Deck panel","foil-box",gold,(.62,.56,.18),(side*.42,.94,deck+.098))
        g.rod("Harness",(side*.42,1.12,deck+.17),(side*.83,.64,deck+.075),.037,"Graphite")
    for fixture in REFLECTORS:
        reflector(g, *fixture, depth)
    wings(g, width, span, spec["wingRows"])
    g.inspection_camera("apertures","Aft-mounted reflectors",(0,-2.63,-.45),(.22,-1,.83),2.62)
    g.inspection_camera("payload","Earth-facing equipment",(0,0,deck),(-.53,-.1,1),2.24)
