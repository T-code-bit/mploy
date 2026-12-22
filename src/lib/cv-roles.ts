// Target-role catalog for AI CV Revamp (Brian 2026-12-22): revamp a CV
// toward a normal market job — Engineer, Teacher, Lecturer, Pilot and
// everything in between — while keeping every fact truthful.
export interface CvRoleCategory { name: string; icon: string; roles: string[] }

export const GENERAL_ROLE = "General / ATS only";

export const CV_ROLE_CATEGORIES: CvRoleCategory[] = [
  { name: "Popular", icon: "⭐", roles: ["Software Engineer", "Teacher", "Lecturer", "Pilot", "Nurse", "Accountant", "Sales Representative", "Customer Care Agent", "Driver", "Chef"] },
  { name: "Engineering & Tech", icon: "🛠️", roles: ["Software Engineer", "Civil Engineer", "Mechanical Engineer", "Electrical Engineer", "Structural Engineer", "Quantity Surveyor", "Architect", "IT Support Technician", "Data Analyst", "Network Administrator", "Web Developer", "Mobile App Developer", "Cybersecurity Analyst", "Systems Administrator", "Electrical Technician", "Plumber", "Welder", "Carpenter", "Mason", "Auto Mechanic"] },
  { name: "Education", icon: "🎓", roles: ["Teacher", "Lecturer", "Tutor", "Head Teacher", "Principal", "School Administrator", "Early Childhood Teacher", "Special Needs Teacher", "Trainer", "Librarian", "Research Assistant", "Academic Registrar"] },
  { name: "Aviation & Transport", icon: "✈️", roles: ["Pilot", "Cabin Crew", "Aircraft Maintenance Engineer", "Air Traffic Controller", "Flight Dispatcher", "Driver", "Truck Driver", "Logistics Officer", "Fleet Manager", "Warehouse Assistant", "Courier Rider", "Marine Officer"] },
  { name: "Health", icon: "🩺", roles: ["Nurse", "Clinical Officer", "Doctor", "Pharmacist", "Pharmaceutical Technologist", "Laboratory Technologist", "Radiographer", "Physiotherapist", "Nutritionist", "Community Health Worker", "Medical Records Officer", "Dentist"] },
  { name: "Business & Finance", icon: "💼", roles: ["Accountant", "Auditor", "Bank Teller", "Finance Officer", "Procurement Officer", "Human Resources Officer", "Office Administrator", "Secretary", "Receptionist", "Business Development Officer", "Project Manager", "Operations Manager", "Insurance Agent", "Real Estate Agent", "Data Entry Clerk"] },
  { name: "Sales & Marketing", icon: "📣", roles: ["Sales Representative", "Marketing Officer", "Digital Marketer", "Social Media Manager", "Graphic Designer", "Content Writer", "Brand Ambassador", "Retail Sales Assistant", "Cashier", "Shop Attendant", "Call Centre Agent", "Customer Care Agent"] },
  { name: "Hospitality & Services", icon: "🏨", roles: ["Chef", "Cook", "Waiter / Waitress", "Barista", "Bartender", "Hotel Receptionist", "Housekeeper", "Tour Guide", "Travel Consultant", "Beautician", "Hairdresser / Barber", "Tailor", "Cleaner"] },
  { name: "Security & Public Service", icon: "🛡️", roles: ["Security Guard", "Police Officer", "Soldier", "Firefighter", "Prison Officer", "County Enforcement Officer", "Social Worker", "NGO Programme Officer", "Field Officer", "Monitoring & Evaluation Officer"] },
  { name: "Agriculture & Environment", icon: "🌱", roles: ["Agricultural Officer", "Farm Manager", "Veterinary Officer", "Animal Health Assistant", "Environmental Officer", "Horticulturist", "Agribusiness Officer"] },
  { name: "Media & Creative", icon: "🎬", roles: ["Journalist", "Photographer", "Videographer", "Video Editor", "Radio Presenter", "Public Relations Officer", "Animator", "Interior Designer"] },
  { name: "Legal", icon: "⚖️", roles: ["Advocate / Lawyer", "Legal Assistant", "Paralegal", "Court Clerk", "Compliance Officer"] },
];

export const ALL_CV_ROLES: string[] = Array.from(
  new Set(CV_ROLE_CATEGORIES.flatMap((c) => c.roles)),
).sort((a, b) => a.localeCompare(b));

export function searchCvRoles(query: string, limit = 24): string[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const starts = ALL_CV_ROLES.filter((r) => r.toLowerCase().startsWith(q));
  const contains = ALL_CV_ROLES.filter(
    (r) => !starts.includes(r) && r.toLowerCase().includes(q),
  );
  return [...starts, ...contains].slice(0, limit);
}

export function cleanTargetRole(role: string): string {
  return role.replace(/\s+/g, " ").trim().slice(0, 80);
}
