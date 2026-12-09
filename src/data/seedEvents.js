import { buildSimulatedPlan } from '../services/agentEngine';
import { uid } from '../utils/formatters';

export function createSeedEvents() {
  const festInput = {
    title: 'SyntaxFest 2026: National Tech & Music Fest',
    type: 'college-fest',
    date: '2026-12-28',
    startTime: '09:00',
    endTime: '21:00',
    venue: 'University Amphitheater & Innovation Hall',
    guests: 500,
    budget: 250000,
    currency: 'INR',
    budgetPreferences: {
      venue: 40000,
      food: 60000,
      decoration: 30000,
      entertainment: 85000,
      emergencyReserve: 35000,
    },
    requirements: {
      theme: 'Neon Cyber-Futurism',
      food: 'Veg & Non-Veg Street Food Stalls + Hydration Stations',
      decoration: 'LED Trussing, Neon Stage Backdrop & Hologram Entrance Arch',
      entertainment: 'Indie Rock Band + EDM DJ Finale',
      activities: '12-Hour Hackathon Pitch & Robotics Arena',
      instructions: 'Maintain strict sound curfew by 21:00 and keep dual power backup ready.',
    },
  };
  const festPlan = buildSimulatedPlan(festInput);
  festPlan.checklist = festPlan.checklist.map((task, idx) =>
    idx === 0 || idx === 1 ? { ...task, completed: true } : task
  );

  const workshopInput = {
    title: 'Agentic AI Systems Bootcamp',
    type: 'workshop',
    date: '2026-12-19',
    startTime: '09:30',
    endTime: '17:00',
    venue: 'CyberHub Studio, Bengaluru',
    guests: 60,
    budget: 75000,
    currency: 'INR',
    budgetPreferences: {
      venue: 18000,
      food: 21000,
      decoration: 6000,
      entertainment: 21000,
      emergencyReserve: 9000,
    },
    requirements: {
      theme: 'Clean Developer Lab',
      food: 'Artisanal Coffee Breaks + Working Lunch Boxes',
      decoration: 'Branded Standees & Minimalist Stage Desk',
      entertainment: 'Lightning Demo Showcase & Fireside Q&A',
      activities: 'Hands-On Multi-Agent Coding Sprint',
      instructions: 'Ensure 300 Mbps backup fiber line and surge strips at every table.',
    },
  };
  const workshopPlan = buildSimulatedPlan(workshopInput);
  workshopPlan.checklist = workshopPlan.checklist.map((task, idx) =>
    idx === 0 ? { ...task, completed: true } : task
  );

  return [
    {
      id: uid('evt'),
      createdAt: '2026-12-08T09:30:00.000Z',
      ...festInput,
      ...festPlan,
    },
    {
      id: uid('evt'),
      createdAt: '2026-12-07T14:15:00.000Z',
      ...workshopInput,
      ...workshopPlan,
    },
  ];
}
