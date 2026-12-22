import { mobileThemes } from '../src/theme/tokens';

const BADGES = [
  'feeding',
  'sleep',
  'hygiene',
  'note',
  'announcement',
  'poll',
  'chat',
  'reportCard',
  'tasks',
  'occurrence',
  'praise',
  'finance',
] as const;

describe('tokens v3.0', () => {
  it('mantém a paleta Manhã Escolar e Noite Acolhedora', () => {
    expect(mobileThemes.light.background).toBe('#F6F8FC');
    expect(mobileThemes.light.card).toBe('#FFFFFF');
    expect(mobileThemes.light.primary).toBe('#2563EB');
    expect(mobileThemes.dark.background).toBe('#0F172A');
    expect(mobileThemes.dark.card).toBe('#1E293B');
    expect(mobileThemes.dark.primary).toBe('#60A5FA');
  });

  it('expõe os 12 badges de ícones nos dois modos', () => {
    for (const key of BADGES) {
      expect(mobileThemes.light.iconBadges[key].bg).toMatch(/^#/);
      expect(mobileThemes.dark.iconBadges[key].fg).toMatch(/^#/);
    }
  });
});
