import React from 'react';
import { Check, CheckCheck, Clock } from 'lucide-react';
import Avatar from './Avatar';
import { formatMessageDate } from '@/lib/format-date';

interface MessageItemProps {
    content: string;
    createdAt: string;
    readAt?: string | null;
    isOptimistic?: boolean;
    isMe: boolean;
    showAvatar: boolean;
    senderId: string;
}

const MessageItem: React.FC<MessageItemProps> = React.memo(({ content, createdAt, readAt, isOptimistic, isMe, showAvatar, senderId }) => {
    const formattedTime = new Date(createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const formattedDate = formatMessageDate(createdAt) ?? '';

    return (
        <div className={`flex ${isMe ? 'justify-end' : 'justify-start'} mb-3 animate-fade-in-up`}>
            {!isMe && (
                <div className="w-8 mr-2 flex-shrink-0">
                    {showAvatar && <Avatar seed={senderId} className="w-8 h-8" />}
                </div>
            )}
            <div
                className={`max-w-[78%] sm:max-w-[70%] px-4 py-3 rounded-2xl shadow-glass-sm ${isMe
                    ? 'bg-gradient-to-r from-brand-start to-brand-end text-white rounded-br-md'
                    : 'glass-surface text-muted rounded-bl-md border border-line/20'
                    }`}
            >
                <p className="text-sm sm:text-base whitespace-pre-wrap break-words">{content}</p>
                <p className={`text-[10px] mt-1.5 ${isMe ? 'text-brand-soft' : 'text-faint'} text-right flex items-center justify-end gap-1`}>
                    <span>{formattedTime}</span>
                    <span>·</span>
                    <span>{formattedDate}</span>
                    {isMe && (
                        isOptimistic ? (
                            <Clock size={11} className="ml-0.5 opacity-75" aria-label="Sending" />
                        ) : readAt ? (
                            <CheckCheck size={12} className="ml-0.5 text-white" aria-label="Read" />
                        ) : (
                            <Check size={11} className="ml-0.5 opacity-80" aria-label="Sent" />
                        )
                    )}
                </p>
            </div>
        </div>
    );
});

MessageItem.displayName = 'MessageItem';

export default MessageItem;
