"""Original, metre-scale exterior illustrations. Optical axes follow local +Z unless noted."""
import json
import math
from pathlib import Path

if __package__:
    from .build_orbit_models import Glb, aim_z, model, wings, write_if_changed
    from .spacecraft_wavefront import wavefront
else:
    from build_orbit_models import Glb, aim_z, model, wings, write_if_changed
    from spacecraft_wavefront import wavefront

ROOT = Path(__file__).resolve().parents[1]
MISSIONS = {m["id"]:m for m in json.loads((ROOT/"data/ephemeris/observatories/catalog.json").read_bytes())["telescopes"]}
NOTE = "Illustrated deployed exterior in metres. Major proportions follow mission imagery. Fittings, thicknesses, finishes and mechanism angles are approximate."
ALLOY, SILVER, BLACK = "Structural alloy", "Silver thermal panel", "Graphite"
GOLD, GLASS = "Gold thermal foil", "Optical glass"


def barrel(g, name, diameter, length, center, material=SILVER, sides=40):
    g.part(name, "cylinder", material, (diameter,diameter,length), center, sides=sides)


def aperture(g, name, diameter, center, normal=(0,0,1)):
    direction = aim_z(normal)
    g.part(name+" baffle rim","thin annulus",ALLOY,(diameter,diameter,diameter*.09),center,direction,40)
    g.part(name+" entrance","cylinder",GLASS,(diameter*.92,diameter*.92,.025),center,direction,40)


def upright_panel(g, width, height, center):
    direction = aim_z((0,-1,0))
    g.part("Sunshade back","box",SILVER,(width,height,.09),center,direction)
    g.part("Sun-facing photovoltaic laminate","panel","Solar cells",
           (width*.97,height*.97,.012),(center[0],center[1]-.055,center[2]),direction)


def secondary(g, rim, target, diameter, name="Secondary mirror"):
    for start in rim:
        g.rod(name+" support",start,target,diameter*.09)
    g.part(name,"cylinder","Reflector glass",(diameter,diameter,.08),target,sides=32)


def webb(g):
    for i in range(5):
        for side in ("upper", "lower"):
            finish = "Sunshield silicon coating" if side == "lower" and i < 2 else "Observatory silver blanket"
            g.part(f"Sunshield membrane {i+1} {side}", f"sunshield {side} face", finish,
                   (13.9-i*.16,21.2-i*.26,.53),(0,0,i*.22))
    g.part("Spacecraft bus","blanketed chassis","Gold insulation",(2.6,3.6,1.05),(0,0,-.60))
    g.part("Optical telescope backplane","box",BLACK,(4.8,.58,4.45),(0,.6,4.05))
    radius = .755
    for q in range(-2,3):
        for r in range(-2,3):
            if max(abs(q),abs(r),abs(q+r))>2 or (q,r)==(0,0):
                continue
            x = 1.5 * radius * q
            z = math.sqrt(3) * radius * (r + q/2)
            # Tilt the segments into a shallow dish facing the secondary.
            focus_distance = 5.4
            sag = (x*x + z*z) / (4 * focus_distance)
            normal = (-x / (2 * focus_distance), -1, -z / (2 * focus_distance))
            g.part("Primary mirror segment","cylinder","Webb gold mirror",(2*radius*.987,2*radius*.987,.16),
                   (x,.21-sag,4.20+z),aim_z(normal),6)
    focus=(0,-5.2,4.15)
    for p in [(-2.45,.15,3),(2.45,.15,3),(0,.15,6.45)]:
        g.rod("Deployable secondary support",p,focus,.082)
    g.part("Secondary mirror","cylinder","Webb gold mirror",(.74,.74,.12),focus,aim_z((0,1,0)),32)
    g.rod("Deployable tower",(0,0,.5),(0,.65,3.2),.44,BLACK)


def gaia(g):
    barrel(g,"Twelve-sector deployable sunshield",10,.16,(0,0,0),SILVER,12)
    for i in range(12):
        angle=i*math.tau/12
        g.rod("Sunshield stiffener",(0,0,.10),(4.95*math.cos(angle),4.95*math.sin(angle),.10),.035)
    barrel(g,"Service module",3.3,.65,(0,0,.45),GOLD,12)
    barrel(g,"Thermal tent",3.05,1.8,(0,0,1.6),BLACK,14)
    for angle in (0,math.radians(106.5)):
        n=(math.cos(angle),math.sin(angle),0)
        g.part("Astrometric telescope viewing window","box",GLASS,(.9,.55,.07),
               (1.52*n[0],1.52*n[1],1.75),aim_z(n))


def hipparcos(g):
    barrel(g,"Spacecraft platform",1.85,1.04,(0,0,-.20),GOLD,6)
    g.part("Scanning payload enclosure","blanketed chassis",SILVER,(1.52,1.43,1.1),(0,0,.78))
    aperture(g,"Scanning telescope",.68,(0,-.71,.89),(0,-1,0))
    wings(g,3,1.85,5.55,1.08,2)


def euclid(g):
    g.part("Service module","blanketed chassis",GOLD,(3,2.85,1.05),(0,0,0))
    barrel(g,"Telescope baffle",1.8,2.45,(0,.20,1.65),BLACK)
    aperture(g,"Korsch telescope",1.71,(0,.2,2.9))
    upright_panel(g,3.15,4.1,(0,-1.55,1.18))


def chandra(g):
    barrel(g,"High-resolution mirror housing",1.65,2.05,(0,0,3.85),SILVER)
    barrel(g,"Long optical bench",1.32,6.0,(0,0,-.13),SILVER)
    barrel(g,"Science instrument module",1.65,2.55,(0,0,-4.28),BLACK)
    for radius in (1.48,1.28,1.08,.88):
        g.part("Nested grazing-incidence shell","thin annulus","Reflector glass",(radius,radius,.18),(0,0,4.91),sides=48)
    g.part("Open forward cover","cylinder",SILVER,(1.55,1.55,.08),(0,1.03,5.23),aim_z((0,-.83,.55)),32)
    wings(g,2,1.5,19.5,1.2,3)


def xmm(g):
    barrel(g,"Service and mirror module",2.8,1.6,(0,0,-2.6),GOLD,12)
    barrel(g,"Common optical bench",2.21,5.3,(0,0,.68),BLACK)
    g.part("Focal-plane instrument platform","blanketed chassis",SILVER,(2.77,2.4,.75),(0,0,3.55))
    for angle in (0,2.0944,4.1888):
        x,y=.68*math.cos(angle),.68*math.sin(angle)
        aperture(g,"X-ray mirror module",.66,(x,y,-3.44),(0,0,-1))
    wings(g,2,2.55,16.15,1.6,3)


def fermi(g):
    g.part("Spacecraft bus","blanketed chassis",GOLD,(1.8,1.85,1.25),(0,0,-.45))
    g.part("Large Area Telescope enclosure","box",SILVER,(1.85,1.85,.72),(0,0,.58))
    for i in range(4):
        for j in range(4):
            g.part("Anticoincidence shield tile","box","Radiator tiles",(.435,.435,.04),((i-1.5)*.455,(j-1.5)*.455,.96))
    for n in [(1,0,0),(-1,0,0),(0,1,0),(0,-1,0)]:
        g.part("Burst monitor detector","cylinder","Equipment panels",(.34,.34,.20),(n[0]*.96,n[1]*.96,-.15),aim_z(n))
    wings(g,2,1.82,14.9,1.52,3)


def kepler(g):
    g.part("Service module","blanketed chassis",GOLD,(1.85,1.8,.88),(0,0,-1.87))
    barrel(g,"Photometer assembly",2.35,3.55,(0,0,.23),SILVER)
    aperture(g,"Photometer",1.65,(0,0,2.07))
    upright_panel(g,2.15,3.6,(0,-1.19,.22))


def tess(g):
    g.part("Spacecraft bus","blanketed chassis",GOLD,(1.05,1.06,.66),(0,0,-.2))
    g.part("Four-camera optical deck","box",BLACK,(1.24,.57,.24),(0,0,.26))
    for i in range(4):
        t=math.radians((i-1.5)*24)
        n=(math.sin(t),0,math.cos(t))
        x=(i-1.5)*.29
        g.part("Camera sun baffle","cylinder",BLACK,(.23,.23,.41),(x,0,.53),aim_z(n))
        aperture(g,"Survey camera",.205,(x+.21*n[0],0,.53+.21*n[2]),n)
    wings(g,2,1.09,3.9,.70,2)


def spitzer(g):
    barrel(g,"Spacecraft bus",1.75,.72,(0,0,-1.5),GOLD,8)
    barrel(g,"Cryogenic telescope assembly",1.59,2.65,(0,0,.18),SILVER)
    aperture(g,"Infrared telescope",1.27,(0,0,1.53))
    upright_panel(g,1.80,3.62,(0,-1.05,-.02))


def wise(g):
    g.part("Avionics bus","blanketed chassis",GOLD,(1.67,1.2,.77),(0,0,-.55))
    barrel(g,"Cryostat",1.24,1.48,(0,0,.56),SILVER)
    aperture(g,"Survey telescope",.95,(0,0,1.32))
    upright_panel(g,1.56,1.69,(0,-.82,.18))


def spherex(g):
    g.part("Spacecraft bus","blanketed chassis",GOLD,(1.16,1.23,.54),(0,0,-.38))
    for index,(diameter,z) in enumerate([(3.15,.56),(2.50,.68),(1.87,.81)],1):
        g.part("Photon shield "+str(index),"open telescope cone",SILVER,(diameter,diameter,1.45),(0,0,z),sides=48)
    barrel(g,"Telescope housing",.65,1.08,(0,0,1.02),BLACK)
    aperture(g,"Infrared aperture",.50,(0,0,1.59))
    upright_panel(g,1.62,2.0,(0,-1.33,.34))


def herschel(g):
    barrel(g,"Spacecraft platform",2.7,1,(0,0,-1.49),GOLD,8)
    barrel(g,"Cryostat vessel",2.66,1.8,(0,0,-.10),SILVER)
    g.part("Primary mirror","paraboloid","Reflector glass",(3.5,3.5,.67),(0,0,1.13),sides=56)
    rim=[(1.58*math.cos(a),1.58*math.sin(a),1.41) for a in (0,2.0944,4.1888)]
    secondary(g,rim,(0,0,3.28),.37)
    upright_panel(g,3.23,5.35,(0,-1.89,.34))


def planck(g):
    barrel(g,"Octagonal service module",3.9,.83,(0,0,-.64),GOLD,8)
    for i,d in enumerate([3.6,3.2,2.85]):
        g.part("V-groove radiator "+str(i+1),"frustum",SILVER,(d,d,.32),(0,0,-.02+i*.36),sides=32)
    g.part("Off-axis primary reflector","paraboloid","Reflector glass",(1.9,1.56,.48),(.35,0,1.47),aim_z((.53,0,.85)),48)
    g.part("Secondary reflector","dish","Reflector glass",(1.02,.92,.23),(-.46,0,2.30),aim_z((.75,0,-.66)),32)
    for y in (-.43,.43):
        g.rod("Reflector truss",(-.5,y,.65),(-.49,y,2.26),.085,BLACK)
    barrel(g,"Focal-plane housing",.54,.50,(-.55,0,1.1),BLACK)


SHAPES = {"webb":webb,"gaia":gaia,"hipparcos":hipparcos,"euclid":euclid,"chandra":chandra,
          "xmm-newton":xmm,"fermi":fermi,"kepler":kepler,"tess":tess,"spitzer":spitzer,"wise":wise,
          "spherex":spherex,"herschel":herschel,"planck":planck}


def mission_glb(key):
    row = MISSIONS[key]
    view = [.60,-1.1,.43] if key == "webb" else [.63,-.93,.64]
    profile = {"name":row["name"],"design":"observatory","description":NOTE,
               "appearance":{"previewDirection":view,"previewUp":[0,0,1],"deployedExterior":True},
               "meta":{"references":[row["source"]],"dimension_note":NOTE},
               "modelCredit":{"toScale":False,"author":"OpenBEXI","dimensionNote":NOTE}}
    g = Glb(profile)
    SHAPES[key](g)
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
