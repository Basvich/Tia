import fs from "fs/promises";
import path from "path";

export async function loadSkills() {
  const skillsDir = path.join(process.cwd(), "src", "skills");

  const files = await fs.readdir(skillsDir);
  const skills = [];

  for (const file of files) {
    const full = path.join(skillsDir, file);
    const content = await fs.readFile(full, "utf8");

    skills.push({
      name: file,
      content
    });
  }

  return skills.map(s => s.content);
}