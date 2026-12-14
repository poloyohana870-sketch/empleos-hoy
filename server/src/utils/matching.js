const { safeJsonParse } = require('../db');

function normalize(str) {
  return String(str || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function parseRequiredYears(expLevel) {
  const s = normalize(expLevel);
  if (s.includes('sin experiencia') || s.includes('junior')) return 0;
  if (s.includes('1-2')) return 1;
  if (s.includes('2-3')) return 2;
  if (s.includes('3-5')) return 3;
  if (s.includes('5')) return 5;
  return 1;
}

/**
 * Computes a transparent Computrabajo-style compatibility score (0-99%)
 * between a candidate profile and a job offer.
 */
function computeMatchScore(candidateProfile, jobRow) {
  if (!candidateProfile || !jobRow) return null;

  const skills = Array.isArray(candidateProfile.skills)
    ? candidateProfile.skills
    : safeJsonParse(candidateProfile.skills, []);

  const requirements = Array.isArray(jobRow.requirements)
    ? jobRow.requirements
    : safeJsonParse(jobRow.requirements, []);

  const jobCorpus = normalize(
    [jobRow.title, jobRow.category, jobRow.description, ...requirements].join(' ')
  );
  const candCorpus = normalize(
    [candidateProfile.headline, candidateProfile.summary, ...skills].join(' ')
  );

  // 1. Skills & Keyword Affinity (up to 50 pts)
  const matchedSkills = [];
  for (const sk of skills) {
    const cleanSk = normalize(sk).trim();
    if (!cleanSk) continue;
    const tokens = cleanSk.split(/\s+/).filter((t) => t.length >= 3);
    if (jobCorpus.includes(cleanSk) || tokens.some((t) => jobCorpus.includes(t))) {
      matchedSkills.push(sk);
    }
  }

  let skillPoints = 15; // base profile match
  if (skills.length > 0) {
    const ratio = Math.min(1, matchedSkills.length / Math.min(skills.length, 4));
    skillPoints = 15 + Math.round(ratio * 35);
  }

  // Title words overlap bonus
  const titleWords = normalize(jobRow.title)
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 4);
  const titleMatches = titleWords.filter((w) => candCorpus.includes(w));
  if (titleMatches.length > 0) {
    skillPoints = Math.min(55, skillPoints + Math.min(12, titleMatches.length * 4));
  }

  // 2. Experience Alignment (up to 20 pts)
  const reqYears = parseRequiredYears(jobRow.experience_level);
  const candYears = Number(candidateProfile.experience_years) || 0;
  let expPoints = 10;
  const highlights = [];
  if (candYears >= reqYears) {
    expPoints = 20;
    highlights.push('Cumples con la experiencia');
  } else if (candYears + 1 >= reqYears) {
    expPoints = 14;
  }

  // 3. Zone / Modality Alignment (up to 15 pts)
  let zonePoints = 7;
  const jobZone = normalize(jobRow.zone);
  const candZone = normalize(candidateProfile.zone);
  if (jobRow.modality === 'Remoto' || jobZone.includes('remoto')) {
    zonePoints = 15;
    highlights.push('Modalidad remota compatible');
  } else if (candZone && jobZone && (jobZone.includes(candZone) || candZone.includes(jobZone))) {
    zonePoints = 15;
    highlights.push(`Cerca de ti (${jobRow.zone})`);
  } else if (jobZone.includes('guanare') && candZone.includes('guanare')) {
    zonePoints = 12;
  }

  // 4. Salary Alignment (up to 10 pts)
  let salaryPoints = 8;
  const desired = Number(candidateProfile.desired_salary) || 0;
  const jobMax = Number(jobRow.salary_max) || Number(jobRow.salary_min) || 0;
  if (desired > 0 && jobMax > 0) {
    if (jobMax >= desired) {
      salaryPoints = 10;
      highlights.push('Salario acorde a tu expectativa');
    } else if (jobMax >= desired * 0.8) {
      salaryPoints = 7;
    } else {
      salaryPoints = 4;
    }
  }

  if (matchedSkills.length > 0) {
    highlights.unshift(`${matchedSkills.length} habilidad(es) coinciden`);
  }

  const total = Math.max(35, Math.min(99, skillPoints + expPoints + zonePoints + salaryPoints));

  return {
    score: total,
    matched_skills: matchedSkills.slice(0, 5),
    highlights: highlights.slice(0, 3),
  };
}

module.exports = {
  computeMatchScore,
};
