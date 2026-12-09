/**
 * Labels that used to be hard-coded in German must follow the UI language.
 */
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import i18next from 'i18next';
import { I18nextProvider, initReactI18next } from 'react-i18next';
import de from '../../public/locales/de/common.json';
import en from '../../public/locales/en/common.json';
import { FormattingToolbar } from '@/components/atoms/FormattingToolbar';

const instanceFor = async (lng: 'de' | 'en') => {
  const instance = i18next.createInstance();
  await instance.use(initReactI18next).init({
    lng,
    defaultNS: 'common',
    resources: { de: { common: de }, en: { common: en } },
    interpolation: { escapeValue: false },
  });
  return instance;
};

const renderToolbar = async (lng: 'de' | 'en') => {
  render(
    <I18nextProvider i18n={await instanceFor(lng)}>
      <FormattingToolbar onBold={() => {}} onItalic={() => {}} onLink={() => {}} />
    </I18nextProvider>,
  );
};

describe('UI language of former German-only labels', () => {
  it('shows English toolbar titles in the English UI', async () => {
    await renderToolbar('en');
    expect(screen.getByTitle('Bold (Ctrl/Cmd+B)')).toBeTruthy();
    expect(screen.getByTitle('Italic (Ctrl/Cmd+I)')).toBeTruthy();
    expect(screen.getByTitle('Insert link (Ctrl/Cmd+K)')).toBeTruthy();
  });

  it('keeps the German toolbar titles in the German UI', async () => {
    await renderToolbar('de');
    expect(screen.getByTitle('Fett (Strg/Cmd+B)')).toBeTruthy();
  });

  it('only adds "Uhr" to the time in German', async () => {
    expect((await instanceFor('en')).t('planner.sharedAtTime', { time: '09:30 AM' })).toBe('09:30 AM');
    expect((await instanceFor('de')).t('planner.sharedAtTime', { time: '09:30' })).toBe('09:30 Uhr');
  });

  it('has a translated print credit and link prompt', async () => {
    const english = await instanceFor('en');
    expect(english.t('planner.printCredit')).toBe('Created with sessionplan.de');
    expect(english.t('formatting.linkPrompt')).toBe('Enter URL:');
  });
});
