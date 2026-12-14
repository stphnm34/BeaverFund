import { PickList } from '@/components/ui';
import { formatPeso } from '@/lib/money';
import type { Member } from '@/lib/types';
import { newId, useAppStore, useSettings } from '@/store/app-store';
import { useAuth } from '@/store/auth-store';

/** Picker value meaning "create a new member for this account". */
export const NEW_MEMBER = '__new__';
/** Picker value meaning "don't link to any member". */
export const NO_MEMBER = '__none__';

/**
 * What the picker shows as chosen. `choice` is what the admin tapped, or
 * undefined if they haven't: then an unlinked member with the same name is
 * picked, or else a new member.
 */
export function resolveMemberChoice(choice: string | undefined, name: string, available: Member[]): string {
  if (choice !== undefined) return choice;
  const same = available.find((m) => m.name.trim().toLowerCase() === name.trim().toLowerCase());
  return same ? same.id : NEW_MEMBER;
}

/** Members not linked to any other account. */
export function useAvailableMembers(accountId?: string): Member[] {
  const { members } = useAppStore();
  const { accounts } = useAuth();
  const taken = new Set(accounts.filter((a) => a.id !== accountId && a.memberId).map((a) => a.memberId));
  return members.filter((m) => !taken.has(m.id)).sort((a, b) => a.name.localeCompare(b.name));
}

/**
 * Turns the picker's value into a member id, creating the member when
 * NEW_MEMBER was chosen. Call only once the account itself is valid.
 */
export function useMemberLinker() {
  const settings = useSettings();
  const { save } = useAppStore();
  return (choice: string, name: string): string | undefined => {
    if (choice === NO_MEMBER) return undefined;
    if (choice !== NEW_MEMBER) return choice;
    const id = newId();
    save('members', {
      id,
      name: name.trim(),
      phone: '',
      joinDate: settings.startDate,
      depositAmount: settings.depositAmount,
      createdAt: new Date().toISOString(),
    });
    return id;
  };
}

/**
 * Admin: choose which fund member a client account belongs to: a new member
 * (created on save), an existing one, or none.
 */
export function MemberLinkPicker({
  accountId,
  name,
  selectedId,
  onSelect,
}: {
  accountId?: string;
  /** The account's display name, used for the new member. */
  name: string;
  selectedId: string;
  onSelect: (id: string) => void;
}) {
  const settings = useSettings();
  const available = useAvailableMembers(accountId);
  const newRow = { id: NEW_MEMBER, name: '', phone: '' } as Pick<Member, 'id' | 'name' | 'phone'>;
  const items = [newRow, ...available];

  return (
    <PickList
      title="Member"
      items={items}
      selectedId={selectedId === NO_MEMBER ? null : selectedId}
      // Tapping the chosen row again leaves the account without a member.
      onSelect={(id) => onSelect(id === selectedId ? NO_MEMBER : id)}
      render={(m) =>
        m.id === NEW_MEMBER
          ? {
              title: `New member${name.trim() ? `: ${name.trim()}` : ''}`,
              subtitle: `Added to the Members tab · ${formatPeso(settings.depositAmount)} per deposit`,
            }
          : { title: m.name, subtitle: m.phone || 'Existing member' }
      }
      empty=""
      footer={
        selectedId === NO_MEMBER
          ? 'Not linked: this client can’t see their deposits or send requests.'
          : 'The client’s deposits, loans and requests belong to this member.'
      }
    />
  );
}
