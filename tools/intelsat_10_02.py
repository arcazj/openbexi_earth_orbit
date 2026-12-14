"""Exterior reconstruction in metres, Earth along +Z, wings along X.

MEV-2 approach photography constrains the aft silhouette and struts. The
off-axis dishes, folds and cable routes are fitted exterior approximations.
"""
import math

if __package__:
    from .geo_geometry import solar_wings, tilt_x
else:
    from geo_geometry import solar_wings, tilt_x

SILVER = "Aluminized MLI"
DARK = "Graphite MLI"
GOLD = "Amber MLI"
RAIL = "Structural alloy"
TAPE = "Panel edge tape"
BLACK = "Graphite"
WHITE = "Ceramic coating"
BEARING = -3.12


def aperture(surface, sides, kind):
    """A smooth, shallow square aperture and a separately tensioned insulation cover."""
    def vertex(u, angle):
        c, s = math.cos(angle), math.sin(angle)
        # The superellipse has long straight sides and radiused corners.
        r = .5*u / (abs(c)**5 + abs(s)**5)**.2
        x, y = r*c, r*s
        sag = .39*x*x + .48*y*y
        return (x, y, sag)

    def cover(point):
        x, y, z = point
        # Deterministic radial folds stretch between the root patch and the rim.
        t = math.atan2(y, x)
        r = 2*math.hypot(x, y)
        fold = .012*math.sin(15*t + 8*r) + .005*math.sin(31*t - 4*r)
        return x, y, z - .073 + min(1, r*2)*fold

    def uv(points):
        return [(x+.5, y+.5) for x, y, _ in points]

    previous = None
    for band in range(1, 13):
        current = [vertex(band/12, i*math.tau/sides) for i in range(sides)]
        for i, p in enumerate(current):
            j = (i+1) % sides
            face = [(0, 0, 0), p, current[j]] if previous is None else [previous[i], p, current[j], previous[j]]
            if kind == "IS reflector":
                normals = []
                for x, y, _ in face:
                    n = (-.78*x, -.96*y, 1)
                    normals.append(tuple(v/math.hypot(*n) for v in n))
                surface.face(face, normals, uv(face))
            elif kind == "IS reflector blanket":
                back = [cover(q) for q in reversed(face)]
                # Each triangle has its own normal for the creased back surface.
                for k in range(1, len(back)-1):
                    triangle = [back[0], back[k], back[k+1]]
                    surface.face(triangle, uvs=uv(triangle))
            elif band == 12:
                q = current[j]
                surface.face([cover(p), cover(q), q, p])
        previous = current


def wing_details(g, spec, width, span):
    rows, chord = spec["wingRows"], 2.48
    pitch = solar_wings(g, width, span, chord, rows, cell_material="Intelsat cell strings", open_frame=True)
    for side in (-1, 1):
        g.rod("Array shaft sleeve", (1.22*side, 0, 0), (1.43*side, 0, 0), .36, BLACK)
        for x in (1.28, 1.38):
            g.rod("Shaft clamp", (side*(x-.023), 0, 0), (side*(x+.023), 0, 0), .39, TAPE)
        for end in (-1, 1):
            g.rod("Yoke diagonal", (side*1.407, 0, 0), (side*2.70, end*.79, 0), .038, BLACK)
        for k in range(len(rows)):
            x = side*(span/2 - (k+.5)*pitch)
            for y in (-.96, .96):
                for delta in (-.31, .31):
                    point = (x+delta*pitch, y)
                    g.part("Array insert seat", "cylinder", BLACK, (.10,.10,.007), (*point,.037), sides=12)
                    g.part("Array insert cap", "cylinder", RAIL, (.048,.048,.01), (*point,.043), sides=8)
            for y in (-.94, 0, .94):
                if not k:
                    continue
                hx = x + side*pitch/2
                for dx in (-.064, .064):
                    g.part("Hinge tab", "box", RAIL, (.095,.16,.014), (hx+dx,y,.039))
                g.rod("Panel pivot", (hx,y-.115,.047), (hx,y+.115,.047), .054, BLACK)
            g.part("Wing junction box", "box", BLACK, (.19,.26,.045), (x,-.84,-.064))
            for u in (-.5, .5):
                g.rod("Array return lead", (x,-.84,-.08), (x+pitch*u*.98,-.84,-.053), .019, TAPE)
        g.part("Wing tip rail", "box", RAIL, (.023,chord*.99,.071), (side*(span/2-.0115),0,0))


def aft_deck(g):
    # The bearing face is the reference used by the viewer AND the OBJ assembly.
    z = BEARING
    g.part("Launch adapter ring", "annulus", RAIL, (1.66,1.66,.112), (0,0,z+.056), sides=96)
    g.part("Separation band", "thin annulus", "Silver thermal panel", (1.7,1.7,.14), (0,0,z+.16), sides=96)
    g.part("Adapter base", "annulus", BLACK, (1.75,1.75,.16), (0,0,z+.26), sides=96)
    g.part("Aft thrust frame", "annulus", RAIL, (1.82,1.82,.21), (0,0,z+.41), sides=80)
    # The rolled lip and double wall leave an actual cavity for the captured
    # probe. The opaque bulkhead is recessed beyond the tip in the docked pose.
    for surface, finish in (("bell jacket", "Silver thermal panel"), ("bell interior", "Nozzle liner")):
        g.part("Apogee nozzle "+surface, surface, finish, (.70,.70,.50), (0,0,z+.262), sides=72)
    g.part("Nozzle exit lip", "thin annulus", RAIL, (.712,.712,.025), (0,0,z+.026), sides=72)
    g.part("Throat shadow", "cylinder", BLACK, (.26,.26,.026), (0,0,z+.514), sides=48)
    for i in range(36):
        a = math.tau*i/36
        x, y = math.cos(a), math.sin(a)
        g.part("Adapter bolt", "cylinder", BLACK, (.031,.031,.014), (.581*x,.581*y,z-.003), sides=6)
        if i % 3 == 0:
            g.rod("Adapter gusset", (.84*x,.84*y,z+.15), (.98*x,.98*y,z+.48), .047, RAIL)
            g.rod("Thrust frame spoke", (.56*x,.56*y,z+.27), (.131*x,.131*y,z+.47), .032, RAIL)
    for sign in (-1, 1):
        g.part("Aft rolled blanket", "blanketed chassis", SILVER, (.29,2.35,.22), (sign*1.012,0,-2.71))
        g.part("Aft end closure", "blanketed chassis", SILVER, (1.76,.38,.17), (0,sign*1.04,-2.69))
        for end in (-1, 1):
            g.part("Corner valve cover", "blanketed chassis", DARK, (.36,.32,.215),
                   (sign*.986,end*1.056,-2.822))
            for dx in (-.065,.065):
                g.part("Corner aperture", "thin annulus", RAIL, (.108,.108,.087),
                       (sign*.986+dx,end*1.056,-2.96), sides=20)
                g.part("Corner recess", "cylinder", BLACK, (.102,.102,.03),
                       (sign*.986+dx,end*1.056,-2.952), sides=20)
        for j in range(-4,5):
            g.part("Blanket latch", "box", TAPE, (.073,.052,.029), (sign*1.014,j*.21,-2.827))


def reflectors(g, depth):
    # Looking along +Z from MEV-2 with the +X wing up, the wider
    # aperture is at image left. The inboard root is under its foil skirt.
    for sign, width, breadth, centre, tilt in [(-1,2.36,2.96,3.79,.245),(1,2.30,2.30,3.42,.19)]:
        rotation = tilt_x(sign*tilt)
        origin = (0, sign*centre, 1.36)
        scale = (width,breadth,.84)
        g.part("Intelsat side reflector", "IS reflector", "Woven reflector composite", scale, origin, rotation, 80)
        g.part("Reflector back blanket", "IS reflector blanket", SILVER, scale, origin, rotation, 80)
        g.part("Reflector perimeter", "IS reflector rim", RAIL, scale, origin, rotation, 80)

        def at(x, y, z):
            return (x, origin[1]+sign*(math.cos(tilt)*y-math.sin(tilt)*z),
                    origin[2]+math.sin(tilt)*y+math.cos(tilt)*z)

        out = -.397*breadth
        root = sign*(depth*.5+.10)
        g.part("Antenna deployment pivot", "box", BLACK, (.82,.28,.35), (0,root,1.01))
        g.rod("Antenna trunnion", (-.46,root,1.01), (.46,root,1.01), .149)
        # Paired rails with the X and V braces visible in the final approach.
        for edge in (-1, 1):
            track = [(edge*.28,root,.98), (edge*.36,sign*1.96,.958), at(edge*.45,out,-.076)]
            for a,b in zip(track,track[1:]):
                g.rod("Reflector support strut",a,b,.055)
            g.rod("Crossed reflector strut",track[0],(-track[1][0],*track[1][1:]),.036)
            g.rod("Reflector outer diagonal",track[1],at(0,out,-.086),.033)
            g.rod("Reflector depth brace", (edge*.22,root,1.35), track[2], .042, BLACK)
            g.part("Antenna root socket", "box", BLACK, (.18,.22,.16), at(edge*.45,out,-.031),rotation)
        g.rod("Root saddle",at(-.48,out,-.085),at(.48,out,-.085),.093,RAIL)
        for j in (-1, 1):
            for i in range(5):
                px, py = j*.33*width, (i-2)*.159*breadth
                h = .84*(.39*(px/width)**2+.48*(py/breadth)**2-.073)
                g.part("Reflector blanket tie","cylinder",BLACK,(.029,.029,.022),at(px,py,h-.008),rotation,8)
        # Offset illumination from feed clusters on the Earth-facing deck.
        throat = (.16*sign,1.16*sign,2.98)
        for edge in (-1,1):
            g.rod("Offset feed arm",(.5*edge,1.09*sign,2.62),throat,.049,RAIL)
        for dx, size in ((-.19,.126),(0,.191),(.19,.126)):
            q = tilt_x(sign*.982)
            p = (throat[0]+dx,sign*1.27,2.914)
            g.part("Offset feed horn","frustum","Gold thermal foil",(size,size,.32),p,q,32)
            lip = (p[0],p[1]+sign*.133,p[2]-.089)
            g.part("Feed aperture","thin annulus",RAIL,(size,size,.018),lip,q,32)
            g.part("Feed mouth","cylinder",BLACK,(size*.919,size*.919,.008),
                   (lip[0],lip[1]+sign*.004,lip[2]-.003),q,32)
            g.rod("Feed waveguide",throat,(p[0],p[1]-sign*.119,p[2]+.081),.047,TAPE)


def earth_deck(g, z):
    """Illustrative receiver trays, insulated feed routing and metallic connectors."""
    g.hardware.update({name:{} for name in (
        "Waveguide run","Tray rib","Waveguide flange","Feed tray standoff","Harness strap",
        "Blanket piping","Multiplexer lid","Deck bolt")})
    for side in (-1,1):
        g.part("Feed support rail", "box", BLACK, (1.52,.053,.058), (0,.533*side,z+.097))
        g.part("Feed carrier", "box", RAIL, (.78,.23,.158), (.16*side,1.104*side,z+.198))
        for sign in (-1,1):
            x, y = .46*sign, .81*side
            g.part("Feed multiplexer","foil-box",SILVER,(.45,.48,.23),(x,y,z+.15))
            g.part("Multiplexer lid","box",BLACK,(.38,.417,.023),(x,y,z+.275))
            for i in range(-3,4):
                g.part("Tray rib","box",RAIL,(.325,.031,.029),(x,y+i*.055,z+.293))
            for dx in (-.188,.188):
                for dy in (-.197,.197):
                    g.part("Deck bolt","cylinder",WHITE,(.022,.022,.018),(x+dx,y+dy,z+.287),sides=6)
            g.rod("Feed tray standoff",(x,.55*side,z+.093),(.16*side,1.10*side,z+.266),.043,BLACK)
            for j in range(3):
                u = sign*(.363+j*.092)
                a = (u,.60*side,z+.172)
                b = (u,.41*side,z+.172)
                c = (sign*(.13+j*.076),.29*side,z+.172)
                d = (c[0],.185*side,z+.172)
                for p,q in ((a,b),(b,c),(c,d)):
                    g.rod("Waveguide run",p,q,.046,RAIL if j else TAPE)
                for p in (b,d):
                    g.part("Waveguide flange","box",TAPE,(.058,.026,.058),p)
            g.part("Blanket piping","box",TAPE,(.027,.49,.038),(sign*.84,side*.428,z+.077))
        g.part("Payload trunk","foil-box",DARK,(.397,.363,.132),(.20*side,0,z+.118))
        for k in (-1,1):
            g.part("Harness strap","box",RAIL,(.025,.37,.026),(.20*side+.114*k,0,z+.184))


def spacecraft(g, spec, length, width, span):
    depth = spec["busDepth"]
    g.hardware.update({name:{} for name in (
        "Array insert seat","Array insert cap","Panel pivot","Hinge tab","Array return lead",
        "Adapter bolt","Adapter gusset","Thrust frame spoke","Blanket latch","Radiator tile divider",
        "Blanket seam clip","Harness loop","Reflector blanket tie","Radiator side rail",
        "Wing junction box","Rear stiffener","Backplane conduit","Solar panel frame","Rear array substrate",
        "Glazing bed","Corner aperture","Corner recess","Radiator seam","Bus carry rail")})
    # Keep the first 0.52 m above the adapter available for the apogee bell.
    upper = length + BEARING
    g.part("Service module", "blanketed chassis", SILVER, (width*.971,depth*.969,1.76),(0,0,-1.72))
    g.part("Payload module", "blanketed chassis", GOLD, (width,depth,upper+.84),(0,0,(upper-.84)/2))
    g.part("Module interface", "blanketed chassis", DARK, (2.424,2.555,.126),(0,0,-.84))
    for sign in (-1, 1):
        for z, height in ((-1.70,1.51),(.96,3.24)):
            g.part("Radiator face", "foil-box", "Silver radiator mosaic",
                   (.039,depth*.812,height), (sign*1.201,0,z))
            for i in (-1,0,1):
                g.part("Radiator seam","box",RAIL,(.023,.018,height), (sign*1.225,i*.68,z))
            for i in range(-2,3):
                g.part("Radiator tile divider","box",RAIL,(.016,2.044,.011),(sign*1.223,0,z+i*height/5))
        for edge in (-1, 1):
            g.part("Radiator side rail", "box", RAIL, (.046,.04,5.20), (sign*1.199,edge*1.018,.056))
            g.part("Bus carry rail","box", RAIL, (.041,.038,3.44),(edge*.938,sign*1.26,.92))
            for i in range(10):
                g.part("Blanket seam clip","box",TAPE,(.092,.038,.052),(edge*.938,sign*1.281,-.62+.34*i))
            for z in (-1.98,-1.28):
                g.part("Service bay cover","blanketed chassis",DARK if edge==1 else SILVER,
                       (.84,.089,.58),(edge*.49,sign*1.217,z))
        g.part("Payload waveguide tray","foil-box",GOLD,(1.66,.067,.71),(0,sign*1.26,1.993))
        for a in (-.7,-.63,-.56,.56,.63,.7):
            g.rod("Harness loop", (a,sign*1.3,1.94), (a,sign*1.31,2.76),.032,RAIL)
        g.part("Earth deck blanket","blanketed chassis",GOLD,(.892,1.98,.085),(sign*.46,0,upper+.024))
        for a in (-.71,.71):
            for b in (-.52,.0,.52):
                g.part("Service panel tie", "box", TAPE, (.068,.032,.047),(a,sign*1.266,b-.043))
        g.part("Deck antenna base","cylinder",BLACK,(.245,.245,.24),(sign*.88,sign*.79,upper+.15))
        g.part("Telemetry stalk","cylinder",RAIL,(.044,.044,.52),(sign*.88,sign*.79,upper+.463))
        g.part("Telemetry head","cylinder",WHITE,(.124,.124,.138),(sign*.88,sign*.79,upper+.76))
    earth_deck(g,upper)
    aft_deck(g)
    wing_details(g,spec,width,span)
    reflectors(g,depth)
    g.inspection_camera("aft","Adapter and engine",(0,0,-2.89),(.18,-.22,-1),1.77)
    g.inspection_camera("reflector","Antenna yoke",(0,-2.67,1.19),(.48,-.15,-1),2.82)
    g.inspection_camera("deck","Earth deck",(0,0,2.65),(.5,.34,1),2.24)
