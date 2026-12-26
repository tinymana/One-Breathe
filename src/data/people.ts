import type { AttrId, Attrs } from '../sim/types';
export interface Nation { code: string; name: string; cont: string; first: string[]; last: string[] }
const n = (code: string, name: string, cont: string, first: string, last: string): Nation => ({ code, name, cont, first: first.split(' '), last: last.split(' ') });
export const NATIONS: Nation[] = [
  n('USA', 'United States', 'North America', 'Mason Riley Carter Dana Brooke Jesse Hunter Avery', 'Whitfield Calloway Reyes Boone Hartley Okafor Lindqvist Vance'),
  n('CAN', 'Canada', 'North America', 'Liam Chloe Owen Maude Theo Sadie', 'Tremblay Fraser Beaulieu MacLeod Singh Roy'),
  n('MEX', 'Mexico', 'North America', 'Diego Ximena Mateo Renata Emilio Camila', 'Fuentes Arriaga Cordero Villalobos Zamora Ibarra'),
  n('BHS', 'Bahamas', 'North America', 'Andre Kayla Tavares Simone', 'Rolle Knowles Pinder Ferguson'),
  n('BRA', 'Brazil', 'South America', 'Rafael Luana Thiago Beatriz Caio Marina', 'Siqueira Amaral Nogueira Teixeira Barros Moura'),
  n('COL', 'Colombia', 'South America', 'Santiago Valeria Andres Paula', 'Restrepo Quintero Salazar Mejia'),
  n('ARG', 'Argentina', 'South America', 'Joaquin Lucia Bruno Martina', 'Ferreyra Acosta Benitez Rinaldi'),
  n('FRA', 'France', 'Europe', 'Hugo Camille Bastien Margaux Remy Elodie', 'Delacourt Mercier Vasseur Aubry Lemoine Garnier'),
  n('ITA', 'Italy', 'Europe', 'Matteo Giulia Lorenzo Chiara Davide Alessia', 'Ferrante Moretti Bellandi Costa Romagnoli Sartori'),
  n('GRC', 'Greece', 'Europe', 'Nikos Eleni Stavros Danae Petros Iris', 'Kallergis Manou Vlahos Doukas Zervas Lazarou'),
  n('ESP', 'Spain', 'Europe', 'Pablo Nerea Iker Carla Alvaro Ines', 'Echevarria Montes Vidal Serrano Pons Aranda'),
  n('PRT', 'Portugal', 'Europe', 'Duarte Leonor Tomas Matilde', 'Vasconcelos Carvalho Brito Falcao'),
  n('GBR', 'Great Britain', 'Europe', 'Callum Imogen Rhys Freya Alfie Isla', 'Ashdown Penrose Hargreave Sutcliffe Merrick Tolland'),
  n('DEU', 'Germany', 'Europe', 'Jonas Leonie Felix Annika Moritz Greta', 'Brandtner Kessler Vogt Lindemann Hartwig Seidel'),
  n('SWE', 'Sweden', 'Europe', 'Axel Linnea Viggo Saga', 'Bergstrand Nyholm Ekdahl Sandell'),
  n('NOR', 'Norway', 'Europe', 'Sindre Ingrid Eirik Tuva', 'Haugland Solberg Fossum Rygg'),
  n('POL', 'Poland', 'Europe', 'Kacper Zofia Mikolaj Hania', 'Wisniak Zielonka Borowicz Maliszewska'),
  n('HRV', 'Croatia', 'Europe', 'Luka Petra Ante Mia', 'Kovacic Juric Maras Babic'),
  n('TUR', 'Turkey', 'Europe', 'Emre Defne Kaan Selin', 'Aksoy Demirel Yildirim Ozkan'),
  n('EGY', 'Egypt', 'Africa', 'Karim Nour Youssef Salma', 'Mansour El-Sayed Farag Hegazy'),
  n('ZAF', 'South Africa', 'Africa', 'Ruan Thandi Pieter Lerato', 'Van-Wyk Dlamini Botha Mokoena'),
  n('MAR', 'Morocco', 'Africa', 'Amine Yasmine Rachid Hiba', 'Benkirane Alaoui Tazi Idrissi'),
  n('JPN', 'Japan', 'Asia', 'Haruto Yui Ren Sakura Daichi Mio', 'Kurosawa Hayashida Minamoto Okabe Tsukino Aoyama'),
  n('KOR', 'South Korea', 'Asia', 'Minjun Seoyeon Jiho Hana', 'Kang Yoon Seo Baek'),
  n('PHL', 'Philippines', 'Asia', 'Paolo Althea Rico Bianca', 'Dimaculangan Navarro Bautista Salonga'),
  n('IDN', 'Indonesia', 'Asia', 'Made Putri Bayu Ayu', 'Wirawan Santoso Kusuma Pratiwi'),
  n('MDV', 'Maldives', 'Asia', 'Ibrahim Aishath Hassan', 'Rasheed Naseem Waheed'),
  n('CHN', 'China', 'Asia', 'Wei Lihua Jun Xinyi', 'Zhao Lin Fang Qiao'),
  n('IND', 'India', 'Asia', 'Arjun Ananya Kabir Meera', 'Nair Kulkarni Bhatt Menon'),
  n('ISR', 'Israel', 'Asia', 'Noam Shira Eitan Tamar', 'Barak Shalev Peled Alon'),
  n('AUS', 'Australia', 'Oceania', 'Lachlan Matilda Jarrah Bronte Cooper Tahlia', 'Mackellar Dunstan Hargraves Whitlam Porter Quill'),
  n('NZL', 'New Zealand', 'Oceania', 'Wiremu Aroha Finn Maia', 'Tamihana Rangi Fairburn Holloway'),
];
export const nation = (c: string) => NATIONS.find((x) => x.code === c) ?? NATIONS[0];

export interface Background { id: string; name: string; blurb: string; mod: Partial<Attrs>; money: number }
export const BACKGROUNDS: Background[] = [
  { id: 'swimmer', name: 'Competitive swimmer', blurb: 'Efficient, fit and impatient. Struggles with stillness.', mod: { swim: 9, fin: 7, stream: 6, endur: 6, mental: -4, eq: -4 }, money: 900 },
  { id: 'spear', name: 'Spearfisher', blurb: 'At home at depth, rough around the edges.', mod: { breath: 6, eq: 6, pressure: 7, stream: -4, protocol: -5, coord: 3 }, money: 1000 },
  { id: 'surfer', name: 'Surfer', blurb: 'Calm when held under. Light on technique.', mod: { mental: 9, conf: 6, recovery: 4, fin: -4, eq: -3 }, money: 800 },
  { id: 'diver', name: 'Recreational diver', blurb: 'Knows the gear and the procedures.', mod: { eq: 7, protocol: 8, pressure: 4, breath: -3, endur: -2 }, money: 1300 },
  { id: 'endurance', name: 'Endurance athlete', blurb: 'A huge engine that does not know the water yet.', mod: { endur: 11, recovery: 8, o2eff: 5, eq: -5, stream: -4 }, money: 950 },
  { id: 'beginner', name: 'Complete beginner', blurb: 'No habits, good or bad. Learns faster than anyone.', mod: { mental: -2, eq: -2 }, money: 1100 },
];
export interface Coach { id: string; name: string; nat: string; focus: AttrId[]; fee: number; level: number; bonus: number; line: string }
export const COACHES: Coach[] = [
  { id: 'none', name: 'Train alone', nat: '', focus: [], fee: 0, level: 1, bonus: 0, line: 'No bonus, no bill.' },
  { id: 'okabe', name: 'Mio Okabe', nat: 'JPN', focus: ['mental', 'conf', 'breath'], fee: 60, level: 1, bonus: 0.5, line: 'You are not fighting the water. Stop fighting yourself.' },
  { id: 'vasseur', name: 'Remy Vasseur', nat: 'FRA', focus: ['eq', 'pressure', 'flex'], fee: 80, level: 2, bonus: 0.6, line: 'Earlier than you think. Softer than you think.' },
  { id: 'haug', name: 'Ingrid Haugland', nat: 'NOR', focus: ['endur', 'recovery', 'o2eff'], fee: 110, level: 3, bonus: 0.65, line: 'The dive is won on the rest days.' },
  { id: 'fuentes', name: 'Diego Fuentes', nat: 'MEX', focus: ['fin', 'swim', 'stream'], fee: 140, level: 4, bonus: 0.7, line: 'Long. Quiet. Again.' },
  { id: 'doukas', name: 'Eleni Doukas', nat: 'GRC', focus: ['turn', 'coord', 'protocol'], fee: 170, level: 5, bonus: 0.75, line: 'Records are lost in the last ten seconds.' },
  { id: 'calloway', name: 'Dana Calloway', nat: 'USA', focus: ['breath', 'o2eff', 'pressure', 'mental'], fee: 340, level: 7, bonus: 0.95, line: 'I have been where you are going. It is quiet there.' },
];
export interface Sponsor { id: string; name: string; kind: string; level: number; rep: number; weekly: number; bonus: number; exclusive?: string; goal: { t: 'white' | 'podium' | 'win' | 'depth' | 'photos' | 'events'; n: number; label: string }; weeks: number }
export const SPONSORS: Sponsor[] = [
  { id: 'saltline', name: 'Saltline Surf Co.', kind: 'Apparel', level: 1, rep: 0, weekly: 40, bonus: 250, goal: { t: 'white', n: 2, label: 'Earn 2 white cards' }, weeks: 12 },
  { id: 'lumen', name: 'Lumen Imaging', kind: 'Cameras', level: 1, rep: 4, weekly: 45, bonus: 400, goal: { t: 'photos', n: 4, label: 'Photograph 4 new species' }, weeks: 20 },
  { id: 'brightwater', name: 'Brightwater Foods', kind: 'Nutrition', level: 3, rep: 14, weekly: 95, bonus: 900, goal: { t: 'podium', n: 1, label: 'Reach a podium' }, weeks: 16 },
  { id: 'kestrel', name: 'Kestrel Composites', kind: 'Fins', level: 4, rep: 26, weekly: 130, bonus: 1500, exclusive: 'xfin', goal: { t: 'white', n: 5, label: 'Earn 5 white cards' }, weeks: 24 },
  { id: 'osprey', name: 'Osprey Labs', kind: 'Monofins', level: 5, rep: 38, weekly: 190, bonus: 2400, exclusive: 'xmono', goal: { t: 'win', n: 2, label: 'Win 2 events' }, weeks: 30 },
  { id: 'meridian', name: 'Blue Meridian Watches', kind: 'Timepieces', level: 6, rep: 55, weekly: 320, bonus: 5000, exclusive: 'xsuit', goal: { t: 'podium', n: 3, label: 'Reach 3 podiums' }, weeks: 30 },
  { id: 'aurelia', name: 'Aurelia Airlines', kind: 'Title partner', level: 8, rep: 78, weekly: 650, bonus: 14000, goal: { t: 'win', n: 3, label: 'Win 3 events' }, weeks: 40 },
];
