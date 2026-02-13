import { EmailStyle } from '@/types/note';

export interface EmailSettings {
    style: EmailStyle;
    greeting: string;
    signature: string;
    userName: string;
}

const STORAGE_KEY = 'notewright_email_settings';

const DEFAULT_SETTINGS: EmailSettings = {
    style: 'professional',
    greeting: 'Hi {name},',
    signature: 'Best regards,\n{userName}',
    userName: '',
};

export function getEmailSettings(): EmailSettings {
    if (typeof window === 'undefined') return DEFAULT_SETTINGS;
    const stored = localStorage.getItem(STORAGE_KEY);
    if (!stored) return DEFAULT_SETTINGS;
    try {
        return { ...DEFAULT_SETTINGS, ...JSON.parse(stored) };
    } catch {
        return DEFAULT_SETTINGS;
    }
}

export function saveEmailSettings(settings: Partial<EmailSettings>): void {
    if (typeof window === 'undefined') return;
    const current = getEmailSettings();
    const updated = { ...current, ...settings };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
}

export function getGreetingOptions(style: EmailStyle): string[] {
    switch (style) {
        case 'formal':
            return [
                'Dear {name},',
                'To {name},',
                'Dear Mr./Ms. {name},',
            ];
        case 'casual':
            return [
                'Hi {name},',
                'Hey {name},',
                'Hello {name}!',
                'Hi there,',
            ];
        case 'professional':
        default:
            return [
                'Hi {name},',
                'Hello {name},',
                'Dear {name},',
            ];
    }
}

export function getSignatureOptions(style: EmailStyle): string[] {
    switch (style) {
        case 'formal':
            return [
                'Sincerely,\n{userName}',
                'Respectfully,\n{userName}',
                'Yours truly,\n{userName}',
            ];
        case 'casual':
            return [
                'Thanks,\n{userName}',
                'Cheers,\n{userName}',
                'Best,\n{userName}',
                'Talk soon,\n{userName}',
            ];
        case 'professional':
        default:
            return [
                'Best regards,\n{userName}',
                'Regards,\n{userName}',
                'Kind regards,\n{userName}',
                'Best,\n{userName}',
            ];
    }
}

export function getDefaultGreeting(style: EmailStyle): string {
    return getGreetingOptions(style)[0];
}

export function getDefaultSignature(style: EmailStyle): string {
    return getSignatureOptions(style)[0];
}
