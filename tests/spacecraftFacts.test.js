import assert from 'node:assert/strict';
import fs from 'node:fs';
import {formatMass, missionRows, spacecraftFacts} from '../js/spacecraftFacts.js';

const catalog = JSON.parse(fs.readFileSync('data/spacecraft-facts.json', 'utf8'));
const missions = JSON.parse(fs.readFileSync('data/mission-facts.json', 'utf8'));
const details = spacecraftFacts(catalog, missions, '38356', {
    object_type: 'PAYLOAD', international_designator: '2012-030A'
});
assert.equal(details.mission_type, 'Communications');
assert.equal(details.flight.operator, 'Intelsat');
assert.match(details.flight.nominal_orbit, /166° East/);
assert.match(details.observed_orbit, /UTC/);
assert.equal(details.launch_vehicle, 'Zenit-3SL');
assert.equal(details.launch_mass_kg, 5600);
assert.equal(details.alternate_mass, formatMass(5540));
assert.equal(details.flight.planned_lifetime, 'At least 18 years');
assert.equal(details.launch_date, '2012-06-01');
assert.equal(details.flight.nominal_array_power_kw, undefined);
assert.match(formatMass(26.25, true), /kg \(estimated\)/);
assert.equal(formatMass(0), null);
assert.equal(formatMass(Infinity), null);
assert.deepEqual(spacecraftFacts(catalog, missions, '38356', {object_type:'DEBRIS'}), {});
assert.deepEqual(spacecraftFacts(catalog, missions, '38356', {international_designator:'2020-001A'}), {});
assert.deepEqual(spacecraftFacts(null, null, 38356), {});
assert.equal(spacecraftFacts(catalog, null, 38356).launch_mass_kg, 5540);
assert.equal(spacecraftFacts(null, missions, 44714).mission_type, 'Communications');
assert.equal(spacecraftFacts(catalog, missions, 44714, {object_id:'obx:norad:44714'}).flight.operator, 'SpaceX');
assert.equal(spacecraftFacts(catalog, missions, 44714).flight.planned_lifetime, undefined);
assert.equal(spacecraftFacts(catalog, missions, 44058).flight.planned_lifetime, 'At least 7 years');
assert.match(spacecraftFacts(catalog, missions, 41920).flight.planned_lifetime, /15 years/);
assert.equal(spacecraftFacts(catalog, missions, 24792).flight, undefined);
assert.equal(spacecraftFacts(catalog, missions, 40697).flight.planned_lifetime, '7.25 years');
assert.equal(spacecraftFacts(catalog, missions, 20580).flight.average_power_kw, 2.1);
assert.equal(spacecraftFacts(catalog, missions, 25544).mission_type, 'Human spaceflight');
assert.equal(Object.fromEntries(missionRows(spacecraftFacts(catalog, missions, 28187)))['End-of-life power'], '9.6 kW');
assert.equal(Object.fromEntries(missionRows(spacecraftFacts(catalog, missions, 68495)))['Nominal solar array power'], '20 kW');
assert(Object.values(missions.missions).every(([piece, code, family]) =>
    piece && missions.types[code] && (!family || missions.families[family])));
console.log('Spacecraft mission data and identity checks passed.');
