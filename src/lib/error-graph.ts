import { getSubject, getTopicName } from "./data/subjects";
import type { QuizAttempt, CustomQuizAttempt } from "./data/types";

type Row = QuizAttempt | CustomQuizAttempt;

export function errorGraph(standard: QuizAttempt[], custom: CustomQuizAttempt[]) {
  const groups = new Map<string, Row[]>();
  for (const row of [...standard, ...custom]) {
    if (("isDemo" in row && row.isDemo) || !row.total) continue;
    const key = JSON.stringify("subjectId" in row
      ? ["built", row.subjectId, row.topicId]
      : ["typed", row.subjectName.trim(), row.topicName.trim()]).toLowerCase();
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)?.push(row);
  }
  return [...groups].flatMap(([key, rows]) => {
    rows.sort((a,b) => b.takenAt.localeCompare(a.takenAt));
    const misses = rows.filter(r => r.correct < r.total);
    const last = misses[0], latest = rows[0];
    if (!last || !latest) return [];
    const subjectId = "subjectId" in last ? last.subjectId : undefined;
    const subject = "subjectId" in last ? getSubject(last.subjectId).name : last.subjectName;
    const topic = "subjectId" in last ? getTopicName(last.subjectId,last.topicId) : last.topicName;
    const clean = latest.correct === latest.total;
    const wrong = last.wrong ?? 0, skipped = last.skipped ?? 0;
    const unknown = Math.max(0,last.total-last.correct-wrong-skipped);
    const priority = clean ? 0 : (2*wrong+skipped+unknown)/last.total + Math.min(3, misses.length)*0.25;
    return [{key, subjectId, subject, topic, latest, last, clean, wrong, skipped, unknown,
      priority, misses, previous: rows[1], check: checks["topicId" in last ? last.topicId : ""] ??
        (/rotational motion|torque/i.test(topic) ? checks["rotation"] : undefined)}];
  }).sort((a,b) => b.priority-a.priority || b.latest.takenAt.localeCompare(a.latest.takenAt));
}

type Check = [string,string,string,string,number,string];
const checks: Record<string, Check> = {
  algebra:["Inverse operations","If 3x + 2 = 14, what is x?","4","6",0,"Subtract 2 from both sides, then divide by 3."],
  geometry:["Angle sums","Two angles of a triangle are 35° and 65°. Find the third.","90°","80°",1,"The angles add to 180°. Subtract 100°."],
  forces:["Net force","A cart experiences 8 N right and 3 N left. Find the net force.","5 N right","11 N right",0,"Opposing forces subtract. The larger force points right."],
  electricity:["Ohm’s law","A 3 Ω resistor has 12 V across it. Find the current.","36 A","4 A",1,"Current equals voltage divided by resistance."],
  cells:["Cell structures","Which structure regulates entry into a cell?","Membrane","Ribosome",0,"The membrane controls exchange. Ribosomes build proteins."],
  ecology:["Energy flow","Which organism is a producer?","Rabbit","Grass",1,"Grass converts light energy into stored chemical energy."],
  atoms:["Atomic number","Which count defines the element?","Protons","Neutrons",0,"Isotopes can differ in neutron count while keeping the same proton count."],
  reactions:["Conservation of atoms","In 2H₂ + O₂ → 2H₂O, how many hydrogen atoms are on the left?","2","4",1,"Two molecules each contain two hydrogen atoms."],
  grammar:["Subject agreement","The box of pencils ___ here.","is","are",0,"The subject is the singular noun box."],
  literature:["Figurative language","“The lake was a mirror” uses which device?","Simile","Metaphor",1,"The lake is directly described as a mirror."],
  ww1:["Historical sequence","Which came first?","Sarajevo assassination","Armistice of 1918",0,"The assassination in 1914 preceded the 1918 armistice."],
  "civil-rights":["Forms of protest","What does a consumer boycott involve?","Voting","Refusing purchases",1,"Withholding purchases applies economic pressure."],
  rotation:["Moment arm","For a fixed force and lever length, which angle between them gives maximum torque?","90°","0°",0,"Torque magnitude is rF sin θ. Only the perpendicular component contributes."],
};
