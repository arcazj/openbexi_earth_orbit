"""Original, metre-scale exterior illustrations. Optical axes follow local +Z unless noted."""
import json
import math
from pathlib import Path

if __package__:
    from .build_orbit_models import Glb, Surface, aim_z, model, unit, write_if_changed
    from . import survey_telescopes
    from .spacecraft_wavefront import wavefront
else:
    from build_orbit_models import Glb, Surface, aim_z, model, unit, write_if_changed
    import survey_telescopes
    from spacecraft_wavefront import wavefront

ROOT = Path(__file__).resolve().parents[1]
MISSIONS = {m["id"]:m for m in json.loads((ROOT/"data/ephemeris/observatories/catalog.json").read_bytes())["telescopes"]}
NOTE = "Illustrated deployed exterior in metres. Major proportions follow mission imagery. Fittings, thicknesses, finishes and mechanism angles are approximate."
ALLOY, SILVER, BLACK = "Structural alloy", "Silver thermal panel", "Graphite"


def barrel(g, name, diameter, length, center, material=SILVER, sides=40):
    g.part(name, "cylinder", material, (diameter,diameter,length), center, sides=sides)


def hubble(g, length, width, span):
    """Post-servicing exterior. Local +Z is the optical axis, +X the array hinge."""
    references = ["https://science.nasa.gov/mission/hubble/observatory/design/",
                  "https://science.nasa.gov/mission/hubble/observatory/design/electrical-power/",
                  "https://planet4589.org/space/gcat/index.html"]
    g.profile = {**g.profile, "appearance":{"previewDirection":[.53,-1,.76], "previewUp":[0,0,1],
                                         "deployedExterior":True},
                 "meta":{**g.profile["meta"], "references":references, "dimension_note":NOTE}}
    alloy, foil, trim = "Polished instrument alloy", "Observatory silver blanket", "Panel edge tape"
    g.hardware.update({k:{} for k in ("Handrails","Fasteners","Harness","Door hinge","Baffle rings",
                                        "Service panels","Radiator seams","Blanket retaining band")})
    aft, front, diameter = -length/2, length/2, width*.74
    # Smooth instrument bay, service doors and the aft docking fixture.
    g.part("Aft shroud","station hull","HST thermal tiles",(width,width,-3.1-aft),(0,0,(aft-3.1)/2),sides=96)
    barrel(g,"Equipment bay",width*.965,2.1,(0,0,-2.05),ALLOY,48)
    for i in range(24):
        a = i*math.tau/24
        u,v = math.cos(a), math.sin(a)
        def at(r, z, offset=0):
            return (r*u-offset*v,r*v+offset*u,z)
        g.rod("Radiator seams",at(width/2,aft),at(width/2,-3.1),.021,alloy)
        if i % 2:
            continue
        turn = (0,0,math.sin(a/2),math.cos(a/2))
        for r,w,h,material in [(2.01,1.05,1.85,alloy),(2.04,.93,1.65,"HST radiator")]:
            g.part("Service panels","box",material,(.07,w,h),at(r,-2.05),turn)
        for z in (-2.78,-1.32,aft+.1):
            for offset in (-.39,.39):
                g.part("Fasteners","box",trim,(.065,.09,.086),at(2.075,z,offset),turn)
        for z in (-5.95,-4.35,-2.45):
            g.rod("Handrails",at(2.21,z),at(2.21,z+.63),.036,trim)
            for end in (z,z+.63):
                g.rod("Handrails",at(2.07,end),at(2.21,end),.045,alloy)
        g.rod("Harness",at(.77,aft-.06),at(1.98,aft-.06),.046,alloy)
    g.part("Docking ring","thin annulus",alloy,(1.68,1.68,.24),(0,0,aft-.12),sides=64)
    barrel(g,"Aft plate",1.56,.03,(0,0,aft-.11),"Anodized baffle")
    # Open thermal sleeves over a recessed, light-absorbing optical cavity.
    barrel(g,"Forward bulkhead",width*.96,.14,(0,0,-1),alloy,96)
    for i,(start,end) in enumerate([(-1,1.55),(1.55,4.18),(4.18,front)]):
        a = i*.51
        g.part("Silver thermal blanket","foil sleeve",foil,(diameter,diameter,end-start),
               (0,0,(start+end)/2),(0,0,math.sin(a),math.cos(a)),96)
    for z,d in [(aft,width),(-3.1,width),(-1,width*.965),(-.86,diameter),(1.55,diameter),
                (4.18,diameter),(front-.28,diameter),(front,diameter)]:
        g.part("Blanket retaining band","thin annulus",alloy,(d+.065,d+.065,.092),(0,0,z),sides=80)
        g.part("Blanket retaining band","thin annulus",trim,(d+.078,d+.078,.018),(0,0,z+.012),sides=80)
    for i in range(6):
        a = (i+.3)*math.tau/6
        x,y = (diameter/2+.025)*math.cos(a),(diameter/2+.025)*math.sin(a)
        g.rod("Harness",(x,y,-1),(x,y,front),.037,alloy)
        for j in range(10):
            g.part("Fasteners","box",trim,(.095,.085,.058),(x,y,-.7+j*.75))
    g.part("Entrance aperture","thin annulus","Anodized baffle",(diameter-.01,diameter-.01,2.6),
           (0,0,front-1.31),sides=96)
    g.part("Optical cavity","station hull","HST flocking",(diameter-.1,diameter-.1,.04),(0,0,front-2.59),sides=96)
    for j in range(7):
        g.part("Baffle rings","thin annulus",BLACK,(2.92,2.92,.028),(0,0,front-.24-j*.34),sides=64)
    for j in range(3):
        a = j*math.tau/3
        g.rod("Secondary spider",(1.45*math.cos(a),1.45*math.sin(a),front-1.65),(0,0,front-1.18),.05,BLACK)
    barrel(g,"Secondary housing",.53,.52,(0,0,front-1.18),BLACK)
    hinge = (0,diameter/2,front+.06)
    g.rod("Door hinge",(-.67,*hinge[1:]),(.67,*hinge[1:]),.14,ALLOY)
    door = (0,hinge[1]+.62,hinge[2]+1.44)
    turn = aim_z((0,-.918,.397))
    g.part("Open aperture door","cylinder",alloy,(diameter,diameter,.12),door,turn,80)
    g.part("Door lining","cylinder","White reflector coating",(3.01,3.01,.014),
           (0,door[1]-.061,door[2]+.027),turn,80)
    for sign in (-1,1):
        g.rod("Door hinge",(sign*.44,1.47,front-.14),(sign*.44,1.75,front+.44),.096,alloy)
        # Steerable high-gain antennas on opposite sides of the equipment bay.
        tip = (.16,sign*4.18,-1.83)
        g.rod("Antenna boom",(0,sign*1.99,-1.83),tip,.083,alloy)
        g.rod("Antenna strut",(.35,sign*2,-2.16),tip,.029,ALLOY)
        g.part("Antenna gimbal","sphere",trim,(.25,.25,.25),tip,sides=16)
        g.part("High gain antenna","dish","HST radiator",(1.28,1.28,.88),tip,aim_z((.66*sign,.32*sign,.64)),48)

    pivot = -.67
    chord = 2.74
    for sign in (-1,1):
        g.rod("Array drive",(sign*1.45,0,pivot),(sign*3.58,0,pivot),.16,alloy)
        g.rod("Drive motor",(sign*1.51,0,pivot),(sign*2.21,0,pivot),.45,trim)
        x = sign*(span-chord)/2
        first = len(g.g["nodes"])
        g.rod("Wing spar",(sign*3.04,0,pivot),(sign*span/2,0,pivot),.12,ALLOY)
        for half in (-1,1):
            z = pivot+half*1.81
            g.part("Solar wing frame","box",alloy,(chord,.072,3.48),(x,0,z))
            for face,finish in [(-1,"HST array glass"),(1,"HST reverse cells")]:
                g.part("Photovoltaic strings","panel",finish,(chord-.09,3.4,.008),
                       (x,face*.036,z),aim_z((0,face,0)))
            for edge in (-1,1):
                u = x+edge*(chord/2-.025)
                g.rod("Wing rail",(u,0,pivot),(u,0,z+half*1.75),.076,ALLOY)
                g.rod("Power conduit",(u,.035,pivot),(u,.035,z+half*1.75),.026,trim)
        for part in g.g["nodes"][first:]:
            part["extras"] = {"arrayPivotZ":pivot}
    g.inspection_camera("optics","Aperture",(0,0,front-.3),(.18,-.31,1),2.08)
    g.inspection_camera("array","Solar cells",(x,0,pivot),(.26,-1,.18),2.1)
    g.inspection_camera("shroud","Service bay",(0,0,-3.25),(.65,-1,-.46),3.45)
    g.flush_hardware()
    for node in g.g["nodes"]:
        if node["name"] in ("Fasteners","Harness","Handrails","Radiator seams","Power conduit","Baffle rings"):
            node.setdefault("extras", {})["detail"] = True


def webb_shield(g):
    # The tension lines fan out from the tower. The gaps are wider at the
    # edges than at the core. Offset the warm skins slightly for OBJ viewers.
    corners = [(0,-.5),(.44,-.29),(.5,.16),(0,.5),(-.5,.16),(-.44,-.29)]
    for layer in range(5):
        w, h = 14.162-.15*layer, 21.197-.21*layer
        cold, warm = Surface(), Surface()
        for i,(x,y) in enumerate(corners):
            dx,dy = corners[(i+1)%6]
            def point(t,r):
                u,v = (1-t)*x+t*dx, (1-t)*y+t*dy
                pull = .34 + .48*abs(v) - .31*math.sin(math.pi*t)
                ripple = .026*math.sin(11*math.pi*t + .53*layer)*math.sin(math.pi*t)
                return (u*r, v*r, layer*.085 + r**1.45*(pull+layer*.194+ripple))
            for k in range(16):
                a,b = k/16,(k+1)/16
                for j in range(5):
                    p,q = j/5,(j+1)/5
                    vertices = [point(a,p),point(a,q),point(b,q)]
                    if j:
                        vertices.append(point(b,p))
                    for tri in range(1,len(vertices)-1):
                        face = [vertices[0],vertices[tri],vertices[tri+1]]
                        uv = [(u+.5,v+.5) for u,v,z in face]
                        cold.face(face,uvs=uv)
                        warm.face(face[::-1],uvs=uv[::-1])
                def edge(t):
                    u,v,z = point(t,1)
                    return (u*w,v*h,z)
                g.rod("Edge binding",edge(a),edge(b),.018,ALLOY)
            tip = edge(0)
            if layer == 0:
                g.rod("Shield frame",(0,0,-.33),tip,.11,"Webb graphite")
                g.rod("Tension post",tip,(tip[0],tip[1],tip[2]+1.22),.073,ALLOY)
            else:
                g.rod("Tension cable",tip,(x*14.162,y*21.197,tip[2]+.035),.018,ALLOY)
        silver = "Observatory silver blanket"
        g.part(f"Sunshield membrane {layer+1} upper",cold,silver,(w,h,1))
        g.part(f"Sunshield membrane {layer+1} lower",warm,
               "Sunshield silicon coating" if layer<2 else silver,(w,h,1),(0,0,-.002))


def webb(g):
    graphite = "Webb graphite"
    g.hardware.update({name:{} for name in ("Edge binding","Tension cable","Tension post","Shield frame",
                                             "Mirror truss","Hinge collars","Panel frames","Bus fittings")})
    webb_shield(g)
    g.part("Spacecraft bus","blanketed chassis","Gold insulation",(2.84,3.68,1.38),(0,0,-.9))
    for sign in (-1,1):
        for i in range(5):
            g.part("Bus fittings","box",SILVER,(.095,.51,.84),(1.42*sign,(i-2)*.56,-.95))
        g.part("Star tracker","cylinder",graphite,(.29,.29,.49),(1.5*sign,-1.08,-1.43),
               aim_z((sign,-.2,-.8)))
    g.part("Earth pointing antenna","dish",SILVER,(.88,.88,.63),(0,-.67,-1.83),aim_z((.12,-.4,-1)))
    g.rod("Antenna pedestal",(0,-.67,-1.45),(0,-.67,-1.85),.23,graphite)
    for i in range(5):
        y = 2.55+i*1.36
        g.part("Panel frames","box",ALLOY,(1.96,1.34,.046),(0,y,-1.02))
        g.part("Solar array","panel","Webb solar glass",(1.91,1.29,.01),(0,y,-1.045),aim_z((0,0,-1)))
    g.rod("Array support",(0,1.56,-.95),(0,9.11,-.95),.108,graphite)
    g.part("Momentum flap","box",ALLOY,(2.93,1.58,.035),(0,10.97,-.18),aim_z((0,.78,.63)))
    for x in (-1,1):
        g.rod("Flap hinge",(0,10.5,.5),(x,10.67,.19),.055,graphite)

    # Every facet samples the same parabolic surface so the hexagon edges
    # remain parallel even on the folded-out wings of the primary.
    height, focal = 4.58, 7.12
    radius = 1.32/math.sqrt(3)
    pitch = radius+.009
    frame = Surface()
    def mirror_point(x,z):
        return (x,.21-(x*x+z*z)/(4*focal),height+z)
    def normal(x,y,z):
        return unit((-x/(2*focal),-1,-(z-height)/(2*focal)))
    for q in range(-2,3):
        for r in range(-2,3):
            if max(abs(q),abs(r),abs(q+r))>2 or (q,r)==(0,0):
                continue
            x,z = 1.5*pitch*q, math.sqrt(3)*pitch*(r+q/2)
            center = mirror_point(x,z)
            edge = [mirror_point(x+radius*math.cos(i*math.pi/3),z+radius*math.sin(i*math.pi/3)) for i in range(6)]
            back = [(u,v+.19,w) for u,v,w in edge]
            facet = Surface()
            for i in range(6):
                j = (i+1)%6
                tri = [center,edge[i],edge[j]]
                facet.face(tri,[normal(*p) for p in tri])
                frame.face([edge[j],edge[i],back[i],back[j]])
                if i%2==0:
                    g.rod("Mirror truss",back[i],(x,.86,z+height),.073,graphite)
            frame.face(back[::-1])
            g.part("Primary mirror segment",facet,"Webb gold mirror",(1,1,1))
    g.part("Segment housings",frame,graphite,(1,1,1))
    g.part("Optical backplane","box",graphite,(4.03,.43,4.79),(0,.94,height))
    g.part("Science instrument module","blanketed chassis",graphite,(2.43,2.1,3.3),(0,1.94,height-.12))
    g.part("Aft optics baffle","frustum",graphite,(1.36,1.36,1.27),(0,-.39,height),aim_z((0,-1,0)),6)
    g.part("Aft optics entrance","thin annulus",ALLOY,(.64,.64,.045),(0,-1.04,height),aim_z((0,-1,0)),6)
    focus=(0,.21-focal,height)
    for p in [(-2.47,.19,2.66),(2.47,.19,2.66),(0,.03,7.91)]:
        g.rod("Deployable secondary support",p,focus,.097,SILVER)
        for t in (.04,.49,.78,.94):
            a,b = [[v+(u-v)*f for u,v in zip(focus,p)] for f in (t,t+.033)]
            g.rod("Hinge collars",a,b,.141,graphite)
    g.part("Secondary housing","cylinder",graphite,(.85,.85,.42),focus,aim_z((0,1,0)),12)
    g.part("Secondary mirror","cylinder","Webb gold mirror",(.74,.74,.02),(0,focus[1]+.215,height),aim_z((0,1,0)),48)
    g.rod("Deployable tower",(0,0,.12),(0,.9,3.21),.48,graphite)
    for x in (-1,1):
        g.rod("Tower brace",(0,.15,.44),(x*1.69,.81,2.63),.092,ALLOY)
    g.inspection_camera("primary","Primary mirror",(0,0,height),(.12,-1,.04),3.68)
    g.inspection_camera("shield","Sunshield layers",(0,0,.65),(1,-.25,.035),8.93)
    g.inspection_camera("bus","Sun-facing side",(0,1,-.61),(.35,-.26,-1),6.9)
    g.flush_hardware()
    for node in g.g["nodes"]:
        if node["name"] in ("Edge binding","Tension cable","Mirror truss","Hinge collars","Bus fittings"):
            node["extras"] = {"detail":True}


def mission_glb(key):
    row = MISSIONS[key]
    view = [.60,-1.1,.43] if key == "webb" else survey_telescopes.VIEWS[key]
    profile = {"name":row["name"],"design":"observatory","description":NOTE,
               "appearance":{"previewDirection":view,"previewUp":[0,0,1],"deployedExterior":True},
               "meta":{"references":[row["source"]],"dimension_note":NOTE},
               "modelCredit":{"toScale":False,"author":"OpenBEXI","dimensionNote":NOTE}}
    g = Glb(profile)
    if key == "webb":
        profile["sunshieldFilm"] = True
        profile["meta"]["references"] += ["https://science.nasa.gov/mission/webb/webbs-mirrors/",
                                         "https://science.nasa.gov/mission/webb/webbs-sunshield/"]
        webb(g)
    else:
        profile["modelCredit"]["observatory"] = {"id":key,"frame":row["frame"]}
        if key == "herschel":
            profile["meta"]["references"].append("https://images.nasa.gov/details/PIA16871")
        survey_telescopes.build(g, key)
    return g.bytes()


def main():
    manifests = ROOT/"json/display_satellite_models.json"
    original = manifests.read_text("utf8")
    additions = []
    exports = {}
    for key,row in MISSIONS.items():
        asset = row.get("model", "telescopes/"+key+".glb")
        path = ROOT/"obj"/asset
        path.parent.mkdir(exist_ok=True)
        if key == "hubble":
            profile = json.loads((ROOT/"json/satellites/leo.json").read_bytes())[asset]
            write_if_changed(path, model(profile)[1])
        else:
            write_if_changed(path,mission_glb(key)[1])
        archive = "exports/telescope-"+key+".zip"
        write_if_changed(ROOT/"obj"/archive,wavefront("telescope-"+key,path.read_bytes()))
        exports[asset] = archive
        if asset.startswith("telescopes/"):
            additions.append({"id":asset,"displayName":row["name"],"type":"glb","description":NOTE,
                              "tags":["Astronomy","Space telescope"],"files":{"glb":asset,"wavefront":archive},"textures":[]})
    # Keep the source-controlled hand-authored manifest and original formatting.
    lines = [line for line in original.splitlines() if not line.startswith('    {"id": "telescopes/')]
    for i,line in enumerate(lines):
        if line.startswith('    {"id": "'):
            entry = json.loads(line.strip().rstrip(","))
            if entry["id"] in exports:
                entry["files"]["wavefront"] = exports[entry["id"]]
                lines[i] = "    "+json.dumps(entry,ensure_ascii=False)+("," if line.endswith(",") else "")
    pos = next(i for i,line in enumerate(lines) if line.startswith('    {"id": "meo/'))
    lines[pos:pos] = ["    "+json.dumps(item,ensure_ascii=False)+"," for item in additions]
    write_if_changed(manifests,("\n".join(lines)+"\n").encode())
    index_file = ROOT/"json/satellites/orbit-model-index.json"
    index = json.loads(index_file.read_bytes())
    index["wavefront"].update({k:v for k,v in exports.items() if not k.startswith("telescopes/")})
    write_if_changed(index_file,(json.dumps(index,separators=(",",":"))+"\n").encode())


if __name__ == "__main__":
    main()
