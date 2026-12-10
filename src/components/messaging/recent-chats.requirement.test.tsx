import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { ConversationList } from './ConversationList';
import type { Conversation } from '@/hooks/useMessaging';

vi.mock('@/components/OptimizedImage', () => ({ default: () => null }));

const conversation = (id: string, name: string, messageAt: string): Conversation => ({
  id,
  is_group: false,
  created_at: '2026-01-01T00:00:00.000Z',
  updated_at: '2026-01-01T00:00:00.000Z',
  participants: [
    { id: `${id}-self`, user_id: 'self', is_admin: false, is_muted: false },
    { id: `${id}-other`, user_id: id, is_admin: false, is_muted: false, user: { first_name: name, last_name: '' } },
  ],
  last_message: {
    id: `${id}-message`, conversation_id: id, sender_id: id, content: 'Hello', is_encrypted: false,
    message_type: 'text', created_at: messageAt, deleted_for_everyone: false,
  },
});

describe('Chats are arranged by the most recent message', () => {
  it('The person with the newest message appears first even when the chats arrive in an older order', () => {
    render(
      <MemoryRouter>
        <ConversationList
          conversations={[
            conversation('older', 'Ada', '2026-12-09T08:00:00.000Z'),
            conversation('recent', 'Brian', '2026-12-10T08:00:00.000Z'),
          ]}
          currentConversation={null}
          onSelectConversation={() => {}}
          onNewChat={() => {}}
          onDeleteConversation={() => {}}
          currentUserId="self"
        />
      </MemoryRouter>,
    );

    const older = screen.getByRole('button', { name: /^Ada/ });
    const recent = screen.getByRole('button', { name: /^Brian/ });
    expect(recent.compareDocumentPosition(older)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  });
});
