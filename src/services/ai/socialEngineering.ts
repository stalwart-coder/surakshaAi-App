import { ManipulationTactic } from '../../types/security';

export function evaluateManipulationTactics(text: string): ManipulationTactic[] {
  const tactics: ManipulationTactic[] = [];
  const lower = text.toLowerCase();

  // 1. FEAR
  const fearSnippets: string[] = [];
  if (/(block|suspend|freeze|arrest|custody|warrant|hospital|accident|raid|crime|remand|bandh)/i.test(lower)) {
    const matches = lower.match(/(account\s*block|arrest|police\s*custody|warrant|bandh|accident|hospital)/gi);
    if (matches) fearSnippets.push(...matches);
    tactics.push({
      id: 'tactic-fear',
      name: 'Fear & Threat Imposition',
      intensity: /arrest|remand|rape|accident/i.test(lower) ? 'EXTREME' : 'HIGH',
      description: 'Uses threats of legal arrest, financial loss, or account suspension to induce immediate panic.',
      matchedSnippets: fearSnippets.slice(0, 3),
      icon: 'ShieldAlert'
    });
  }

  // 2. URGENCY
  const urgencySnippets: string[] = [];
  if (/(turant|immediately|urgent|today|aaj\s*hi|aaje|tarat|9:?30\s*pm|within\s*24\s*hours|now|expire)/i.test(lower)) {
    const matches = lower.match(/(turant|immediately|today|aaj\s*hi|aaje|tarat|within\s*\d+\s*hours|9:30\s*pm)/gi);
    if (matches) urgencySnippets.push(...matches);
    tactics.push({
      id: 'tactic-urgency',
      name: 'Artificial Time Pressure',
      intensity: 'HIGH',
      description: 'Manufactures an urgent deadline so the victim cannot verify information with official sources or family.',
      matchedSnippets: urgencySnippets.slice(0, 3),
      icon: 'ClockAlert'
    });
  }

  // 3. AUTHORITY / IMPERSONATION
  const authSnippets: string[] = [];
  if (/(cbi|police|dcp|inspector|trai|rbi|customs|narcotics|officer|adhikari|sbi|hdfc|bank\s*manager|electricity\s*dept)/i.test(lower)) {
    const matches = lower.match(/(cbi|cyber\s*crime|police|dcp|inspector|trai|rbi|customs|officer|sbi)/gi);
    if (matches) authSnippets.push(...matches);
    tactics.push({
      id: 'tactic-authority',
      name: 'Fake Authority Impersonation',
      intensity: /cbi|police|dcp|customs|rbi/i.test(lower) ? 'EXTREME' : 'HIGH',
      description: 'Pretends to be a government or law enforcement officer to exploit respect and obedience to authority.',
      matchedSnippets: authSnippets.slice(0, 3),
      icon: 'BadgeAlert'
    });
  }

  // 4. ISOLATION
  const isolationSnippets: string[] = [];
  if (/(call\s*disconnect\s*mat|don'?t\s*hang\s*up|kisi\s*ko\s*mat\s*batana|stay\s*on\s*call|do\s*not\s*disconnect|secret)/i.test(lower)) {
    const matches = lower.match(/(call\s*disconnect\s*mat\s*karna|don'?t\s*hang\s*up|kisi\s*ko\s*mat\s*batana|do\s*not\s*disconnect)/gi);
    if (matches) isolationSnippets.push(...matches);
    tactics.push({
      id: 'tactic-isolation',
      name: 'Victim Isolation & Coercion',
      intensity: 'EXTREME',
      description: 'Orders the victim to stay on the call and forbids consulting relatives or independent advisors.',
      matchedSnippets: isolationSnippets.slice(0, 3),
      icon: 'UserX'
    });
  }

  // 5. EMOTIONAL EXTORTION
  if (/(bete\s*ko|daughter|son|bacche|family|hospitalized|bachao|surgery|bail)/i.test(lower)) {
    tactics.push({
      id: 'tactic-emotion',
      name: 'Family Emotional Distress',
      intensity: 'EXTREME',
      description: 'Exploits deep parental protective instincts by faking harm to a family member.',
      matchedSnippets: ['bete ko arrest', 'hospital emergency'],
      icon: 'HeartCrack'
    });
  }

  // 6. GREED / LOTTERY
  if (/(won|lakh|crore|prize|lottery|kbc|reward|earn\s*₹?\d+\s*daily|free\s*gift)/i.test(lower)) {
    tactics.push({
      id: 'tactic-greed',
      name: 'Lure of Easy Money / Prize',
      intensity: 'MEDIUM',
      description: 'Entices victim with fake lottery winnings or effortless daily task income to extract upfront fees.',
      matchedSnippets: ['earn daily', 'prize money'],
      icon: 'Sparkles'
    });
  }

  // 7. SENSITIVE CREDENTIAL / OTP SOLICITATION
  if (/(otp|pin|password|cvv|anydesk|teamviewer|quicksupport|apk|remote\s*access)/i.test(lower) && !/do\s*not\s*share/i.test(lower)) {
    tactics.push({
      id: 'tactic-credential',
      name: 'Sensitive Data / Remote Access Trap',
      intensity: 'EXTREME',
      description: 'Attempts to extract one-time passwords, banking PINs, or install screen-sharing software.',
      matchedSnippets: ['share OTP', 'download APK'],
      icon: 'KeyRound'
    });
  }

  return tactics;
}
