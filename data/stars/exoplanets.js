// NASA Exoplanet Archive pscomppars, retrieved 2026-12-06.
// Planet, host, ICRS RA and Dec (degrees), orbital period (days), discovery year and method.
// https://exoplanetarchive.ipac.caltech.edu/TAP/sync
export default [
    ['51 Peg b','51 Peg',344.3675399,20.7690958,4.2307966,1995,'Radial Velocity',['51 Pegasi b','Dimidium']],
    ['55 Cnc e','55 Cnc',133.1468373,28.3298154,.7365474,2004,'Radial Velocity',['55 Cancri e','Janssen']],
    ['HD 209458 b','HD 209458',330.7950219,18.8842419,3.52474859,1999,'Radial Velocity',[]],
    ['Kepler-16 b','Kepler-16',289.0758307,51.757229,228.776,2011,'Transit',[]],
    ['Kepler-186 f','Kepler-186',298.652736,43.9549884,129.9441,2014,'Transit',[]],
    ['Proxima Cen b','Proxima Cen',217.3934657,-62.6761821,11.18465,2016,'Radial Velocity',['Proxima Centauri b']],
    ['TRAPPIST-1 b','TRAPPIST-1',346.6263919,-5.0434618,1.510826,2016,'Transit',[]],
    ['TRAPPIST-1 e','TRAPPIST-1',346.6263919,-5.0434618,6.101013,2017,'Transit',[]]
].map(([name, host, ra, dec, period, year, method, aliases]) =>
    ({id:name, name, host, ra, dec, period, year, method, aliases, type:'Exoplanet', fov:.65}));
