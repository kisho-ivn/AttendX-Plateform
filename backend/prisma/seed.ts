import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import crypto from "crypto";

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });

const teams = [
  {
    name: "Team Nova",
    projectTitle: "Smart Paddy Water Monitor",
    track: "IoT",
    abstract:
      "An ESP32-based sensor kit that measures water level and soil moisture in paddy fields and sends alerts to farmers by SMS, reducing water waste during the Yala season.",
    members: [
      ["Kabeshan R.", "0771000001", "HND/IT/001", true],
      ["Nimal Perera", "0771000002", "HND/IT/002"],
      ["Tharsika S.", "0771000003", "HND/IT/003"],
      ["Ahamed Rizan", "0771000004", "HND/IT/004"],
      ["Dilani Fernando", "0771000005", "HND/IT/005"],
      ["Sajeevan K.", "0771000006", "HND/IT/006"],
    ],
  },
  {
    name: "Code Crafters",
    projectTitle: "Bus Arrival Tracker",
    track: "Web",
    abstract: "A web app that shows live arrival estimates for regional buses using crowd-sourced GPS pings from conductors.",
    members: [
      ["Mathumitha P.", "0772000001", "HND/IT/011", true],
      ["Kasun Silva", "0772000002", "HND/IT/012"],
      ["Fathima Nusra", "0772000003", "HND/IT/013"],
      ["Vithushan J.", "0772000004", "HND/IT/014"],
      ["Ruwan Jayasinghe", "0772000005", "HND/IT/015"],
    ],
  },
  {
    name: "Green Byte",
    projectTitle: "Waste Collection Scheduler",
    track: "Web",
    abstract: "A scheduling and route-planning tool for local council waste trucks, with a public page for residents.",
    members: [
      ["Pirasanth T.", "0773000001", "HND/SE/021", true],
      ["Ishara Madushani", "0773000002", "HND/SE/022"],
      ["Mohamed Aflal", "0773000003", "HND/SE/023"],
      ["Keerthana V.", "0773000004", "HND/SE/024"],
      ["Chamara Bandara", "0773000005", "HND/SE/025"],
      ["Janani M.", "0773000006", "HND/SE/026"],
    ],
  },
  {
    name: "Pixel Pioneers",
    projectTitle: "AR Campus Guide",
    track: "Mobile",
    abstract: "An Android app that overlays directions and lab timetables when students point their camera at campus buildings.",
    members: [
      ["Niroshan A.", "0774000001", "HND/SE/031", true],
      ["Hasini Wickrama", "0774000002", "HND/SE/032"],
      ["Arshad Nizam", "0774000003", "HND/SE/033"],
      ["Thuvaraka S.", "0774000004", "HND/SE/034"],
      ["Lahiru Dias", "0774000005", "HND/SE/035"],
    ],
  },
  {
    name: "Data Drift",
    projectTitle: "Clinic Queue Predictor",
    track: "AI/ML",
    abstract: "Predicts waiting times at outpatient clinics from historic token data and shows them on a public screen.",
    members: [
      ["Sanjeev L.", "0775000001", "HND/DS/041", true],
      ["Piumi Rathnayake", "0775000002", "HND/DS/042"],
      ["Rifkan M.", "0775000003", "HND/DS/043"],
      ["Abinaya K.", "0775000004", "HND/DS/044"],
      ["Gayan Kumara", "0775000005", "HND/DS/045"],
      ["Shalini R.", "0775000006", "HND/DS/046"],
    ],
  },
] as const;

const toPhone = (local: string) => `+94${local.slice(1)}`;

async function main() {
  const email = (process.env.SEED_ADMIN_EMAIL ?? "admin@attendx.local").toLowerCase();
  const password = process.env.SEED_ADMIN_PASSWORD ?? "Admin@123";

  await prisma.user.upsert({
    where: { email },
    update: {},
    create: { name: "Workshop Admin", email, role: "ADMIN", passwordHash: await bcrypt.hash(password, 10) },
  });
  await prisma.user.upsert({
    where: { email: "volunteer@attendx.local" },
    update: {},
    create: {
      name: "Desk Volunteer",
      email: "volunteer@attendx.local",
      role: "VOLUNTEER",
      passwordHash: await bcrypt.hash("Volunteer@123", 10),
    },
  });

  for (const t of teams) {
    const exists = await prisma.team.findUnique({ where: { name: t.name } });
    if (exists) continue;
    await prisma.team.create({
      data: {
        name: t.name,
        projectTitle: t.projectTitle,
        track: t.track,
        abstract: t.abstract,
        members: {
          create: t.members.map((m) => ({ name: m[0], phone: toPhone(m[1]), regNo: m[2], isLeader: m[3] === true })),
        },
      },
    });
  }

  const today = new Date().toISOString().slice(0, 10);
  const existingSession = await prisma.attendanceSession.findFirst({ where: { name: "Buildathon Day 1 – Morning" } });
  const session =
    existingSession ??
    (await prisma.attendanceSession.create({
      data: {
        name: "Buildathon Day 1 – Morning",
        type: "FIRST",
        date: new Date(`${today}T00:00:00.000Z`),
        isActive: true,
        token: crypto.randomBytes(24).toString("base64url"),
      },
    }));

  console.log("\nSeed complete");
  console.log(`  Admin:      ${email} / ${password}`);
  console.log("  Volunteer:  volunteer@attendx.local / Volunteer@123");
  console.log(`  Session:    ${session.name}`);
  console.log(`  Check-in:   http://localhost:3000/checkin?s=${session.token}`);
  console.log("  Try phone:  0771000001 (Team Nova leader)\n");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
