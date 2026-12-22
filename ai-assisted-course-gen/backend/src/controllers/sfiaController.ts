import sfiaData from "../data/sfia.json" with { type: "json" };

interface SfiaSearchParams {
  code?: string;
  name?: string;
}

interface MultiSfiaSearchParams {
  codes?: string[];
  names?: string[];
}

export const findSfiaSkills = ({ codes, names }: MultiSfiaSearchParams) => {
  console.log("findSfiaSkills called")
  return sfiaData.filter((s: any) => {
    const codeMatch = codes?.some(c => c.toLowerCase() === s.Code.toLowerCase());
    const nameMatch = names?.some(n => s.Skill.toLowerCase().includes(n.toLowerCase()));
    return Boolean(codeMatch || nameMatch);
  });
}
