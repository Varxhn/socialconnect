import { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Send,
  ImagePlus,
  Search,
  MessageSquarePlus,
  X,
  MessageCircle,
  SmilePlus,
  BadgeCheck,
} from 'lucide-react';
import api, { resolveMediaUrl } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import { useToast } from '../context/ToastContext';
import Avatar from '../components/Avatar';
import { formatTimeAgo } from '../hooks/useTimeAgo';

const COMPOSER_EMOJIS = [
  '😀', '😂', '🤣', '😍', '🥰', '😘',
  '🤩', '😎', '🥳', '😭', '🤯', '🤔',
  '🙏', '👏', '🙌', '👍', '💯', '🔥',
  '❤️', '💖', '✨', '🎉', '👀', '🚀',
];

const QUICK_MESSAGE_REACTIONS = ['❤️', '😂', '😮', '😢', '😡', '👍', '🔥'];

export default function MessagesPage() {
  const { user } = useAuth();
  const { socket, onlineUserIds = [], syncUnreadCounts } = useSocket() || {};
  const { showToast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const [conversations, setConversations] = useState([]);
  const [activeConvoId, setActiveConvoId] = useState(
    searchParams.get('conversation') || ''
  );
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState('');
  const [mediaFile, setMediaFile] = useState(null);
  const [loadingConvos, setLoadingConvos] = useState(true);
  const [loadingMsgs, setLoadingMsgs] = useState(false);
  const [sending, setSending] = useState(false);
  const [typingUserId, setTypingUserId] = useState('');
  const [emojiPickerOpen, setEmojiPickerOpen] = useState(false);
  const [reactingMsgId, setReactingMsgId] = useState('');

  // New chat modal
  const [newChatOpen, setNewChatOpen] = useState(false);
  const [userQuery, setUserQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);

  const bottomRef = useRef(null);
  const typingTimeoutRef = useRef(null);
  const emojiContainerRef = useRef(null);
  const inputRef = useRef(null);

  const activeConversation = conversations.find((c) => c._id === activeConvoId) || null;
  const partner = activeConversation?.participants?.find((p) => p._id !== user?._id) || null;
  const totalUnread = conversations.reduce(
    (sum, c) => sum + (c.unreadCounts?.[user?._id] || 0),
    0
  );

  useEffect(() => {
    const onDocClick = (e) => {
      if (emojiContainerRef.current && !emojiContainerRef.current.contains(e.target)) {
        setEmojiPickerOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const loadConversations = useCallback(async () => {
    setLoadingConvos(true);
    try {
      const { data } = await api.get('/messages/conversations', { skipCache: true });
      const list = data.conversations || [];
      setConversations(list);
      const paramId = searchParams.get('conversation');
      if (paramId && list.some((c) => c._id === paramId)) {
        setActiveConvoId(paramId);
      } else if (!activeConvoId && list.length > 0) {
        setActiveConvoId(list[0]._id);
      }
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoadingConvos(false);
    }
  }, [searchParams, showToast]);

  useEffect(() => {
    loadConversations();
  }, [loadConversations]);

  const loadMessages = useCallback(
    async (convoId) => {
      if (!convoId || !user?._id) return;
      setLoadingMsgs(true);
      setTypingUserId('');
      setReactingMsgId('');
      try {
        const { data } = await api.get(`/messages/${convoId}`, { skipCache: true });
        setMessages(data.messages || []);
        setConversations((prev) =>
          prev.map((c) =>
            c._id === convoId
              ? { ...c, unreadCounts: { ...(c.unreadCounts || {}), [user._id]: 0 } }
              : c
          )
        );
        syncUnreadCounts?.();
      } catch (err) {
        showToast(err.message, 'error');
      } finally {
        setLoadingMsgs(false);
      }
    },
    [user?._id, syncUnreadCounts, showToast]
  );

  useEffect(() => {
    if (activeConvoId) {
      loadMessages(activeConvoId);
    }
  }, [activeConvoId, loadMessages]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, typingUserId]);

  useEffect(() => {
    if (!socket) return;

    const handleNewMessage = ({ message, conversation }) => {
      if (conversation) {
        setConversations((prev) => {
          const rest = prev.filter((c) => c._id !== conversation._id);
          return [conversation, ...rest];
        });
      }
      if (message.conversationId === activeConvoId) {
        setMessages((prev) => [...prev, message]);
        api.patch(`/messages/${activeConvoId}/read`).then(() => syncUnreadCounts?.()).catch(() => {});
      }
    };

    const handleTyping = ({ senderId, conversationId, isTyping }) => {
      if (conversationId === activeConvoId && senderId !== user?._id) {
        setTypingUserId(isTyping ? senderId : '');
      }
    };

    const handleReacted = ({ messageId, reactions }) => {
      setMessages((prev) =>
        prev.map((m) => (m._id === messageId ? { ...m, reactions } : m))
      );
    };

    socket.on('message:new', handleNewMessage);
    socket.on('chat:typing', handleTyping);
    socket.on('message:reacted', handleReacted);

    return () => {
      socket.off('message:new', handleNewMessage);
      socket.off('chat:typing', handleTyping);
      socket.off('message:reacted', handleReacted);
    };
  }, [socket, activeConvoId, user?._id, syncUnreadCounts]);

  // Serverless polling fallback when Socket.IO is unavailable (e.g. single-project Vercel)
  useEffect(() => {
    if (socket || !user?._id) return;
    const interval = window.setInterval(async () => {
      if (document.visibilityState !== 'visible') return;
      try {
        const convosPromise = api.get('/messages/conversations', { skipCache: true });
        const msgsPromise = activeConvoId
          ? api.get(`/messages/${activeConvoId}`, { skipCache: true })
          : Promise.resolve(null);
        const [convosRes, msgsRes] = await Promise.all([convosPromise, msgsPromise]);
        if (convosRes?.data?.conversations) {
          setConversations(convosRes.data.conversations);
        }
        if (msgsRes?.data?.messages) {
          setMessages(msgsRes.data.messages);
        }
        syncUnreadCounts?.();
      } catch (_) {
        // ignore transient polling failures
      }
    }, 5000);
    return () => window.clearInterval(interval);
  }, [socket, activeConvoId, user?._id, syncUnreadCounts]);

  const handleTypingChange = (val) => {
    setText(val);
    if (!socket || !partner || !activeConvoId) return;
    socket.emit('chat:typing', {
      recipientId: partner._id,
      conversationId: activeConvoId,
      isTyping: true,
    });
    clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = setTimeout(() => {
      socket.emit('chat:typing', {
        recipientId: partner._id,
        conversationId: activeConvoId,
        isTyping: false,
      });
    }, 1200);
  };

  const handleInsertEmoji = (emoji) => {
    setText((prev) => `${prev}${emoji}`);
    inputRef.current?.focus();
  };

  const handleReactMessage = async (messageId, emoji) => {
    setReactingMsgId('');
    try {
      const { data } = await api.post(`/messages/${messageId}/react`, { emoji });
      setMessages((prev) =>
        prev.map((m) => (m._id === messageId ? { ...m, reactions: data.reactions } : m))
      );
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleSend = async (e) => {
    e.preventDefault();
    if (!activeConvoId || (!text.trim() && !mediaFile)) return;
    setSending(true);
    setEmojiPickerOpen(false);
    try {
      const formData = new FormData();
      formData.append('conversationId', activeConvoId);
      formData.append('text', text);
      if (mediaFile) formData.append('media', mediaFile);

      const { data } = await api.post('/messages', formData);
      setMessages((prev) => [...prev, data.message]);
      setConversations((prev) => {
        const rest = prev.filter((c) => c._id !== data.conversation._id);
        return [data.conversation, ...rest];
      });
      setText('');
      setMediaFile(null);
      if (socket && partner) {
        socket.emit('chat:typing', {
          recipientId: partner._id,
          conversationId: activeConvoId,
          isTyping: false,
        });
      }
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSending(false);
    }
  };

  useEffect(() => {
    if (!newChatOpen) return;
    let active = true;
    api
      .get('/users/search', { params: { q: userQuery, limit: 12 } })
      .then(({ data }) => {
        if (active) {
          setSearchResults((data.users || []).filter((u) => u._id !== user?._id));
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [newChatOpen, userQuery, user?._id]);

  const startConversationWith = async (targetUserId) => {
    try {
      const { data } = await api.post('/messages/conversations', {
        recipientId: targetUserId,
      });
      const convo = data.conversation;
      setConversations((prev) => {
        const exists = prev.some((c) => c._id === convo._id);
        return exists ? prev : [convo, ...prev];
      });
      setActiveConvoId(convo._id);
      setSearchParams({ conversation: convo._id });
      setNewChatOpen(false);
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  return (
    <div className="card messages-shell">
      {/* Conversations List */}
      <div
        style={{
          borderRight: '1px solid var(--border-subtle)',
          display: 'flex',
          flexDirection: 'column',
          minHeight: 0,
        }}
      >
        <div
          style={{
            padding: '15px 16px',
            borderBottom: '1px solid var(--border-subtle)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div className="section-icon-badge" style={{ width: 32, height: 32, borderRadius: 10 }}>
              <MessageCircle size={16} strokeWidth={2.2} />
            </div>
            <h2 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 800 }}>Messages</h2>
            {totalUnread > 0 && (
              <span className="nav-badge" style={{ marginLeft: 0, border: 'none' }}>
                {totalUnread > 99 ? '99+' : totalUnread}
              </span>
            )}
          </div>
          <button
            type="button"
            className="icon-btn"
            onClick={() => setNewChatOpen(true)}
            aria-label="New message"
            title="New message"
          >
            <MessageSquarePlus size={16} strokeWidth={2.2} />
          </button>
        </div>

        <div style={{ flex: 1, overflowY: 'auto' }}>
          {loadingConvos ? (
            <div style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
              {[1, 2, 3].map((i) => (
                <div key={i} className="skeleton" style={{ height: 58 }} />
              ))}
            </div>
          ) : conversations.length === 0 ? (
            <div style={{ padding: 28, textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.88rem' }}>
              No conversations yet. Start a chat with someone!
            </div>
          ) : (
            conversations.map((convo) => {
              const other = convo.participants?.find((p) => p._id !== user?._id);
              const isOnline = onlineUserIds.includes(other?._id);
              const unread = convo.unreadCounts?.[user?._id] || 0;
              const isSelected = convo._id === activeConvoId;

              return (
                <button
                  key={convo._id}
                  type="button"
                  onClick={() => {
                    setActiveConvoId(convo._id);
                    setSearchParams({ conversation: convo._id });
                  }}
                  style={{
                    width: '100%',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 12,
                    padding: '13px 16px',
                    border: 'none',
                    borderBottom: '1px solid var(--border-subtle)',
                    background: isSelected ? 'var(--accent-soft)' : 'transparent',
                    color: 'inherit',
                    textAlign: 'left',
                  }}
                >
                  <Avatar user={other} size={44} showOnline isOnline={isOnline} />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                      <strong
                        style={{
                          fontSize: '0.92rem',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 4,
                        }}
                      >
                        <span>{other?.fullName}</span>
                        {other?.isVerified && <BadgeCheck size={14} color="var(--accent)" />}
                      </strong>
                      {convo.lastMessage?.createdAt && (
                        <span style={{ fontSize: '0.73rem', color: 'var(--text-muted)', flexShrink: 0 }}>
                          {formatTimeAgo(convo.lastMessage.createdAt)}
                        </span>
                      )}
                    </div>
                    <div
                      style={{
                        fontSize: '0.82rem',
                        color: unread > 0 ? 'var(--text-primary)' : 'var(--text-muted)',
                        fontWeight: unread > 0 ? 700 : 400,
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                        marginTop: 2,
                      }}
                    >
                      {convo.lastMessage?.text ||
                        (convo.lastMessage?.media?.url ? 'Sent an attachment' : `@${other?.username}`)}
                    </div>
                  </div>
                  {unread > 0 && (
                    <span className="nav-badge" style={{ border: 'none' }}>
                      {unread > 99 ? '99+' : unread}
                    </span>
                  )}
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* Chat Thread */}
      <div style={{ display: 'flex', flexDirection: 'column', minHeight: 0 }}>
        {!activeConversation || !partner ? (
          <div
            style={{
              flex: 1,
              display: 'grid',
              placeItems: 'center',
              padding: 32,
              textAlign: 'center',
            }}
          >
            <div>
              <div
                className="section-icon-badge"
                style={{ width: 54, height: 54, borderRadius: 16, margin: '0 auto 14px' }}
              >
                <MessageCircle size={28} strokeWidth={2.1} />
              </div>
              <h3 style={{ margin: '0 0 8px' }}>Your Real-Time Inbox</h3>
              <p style={{ margin: '0 0 18px', color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
                Select a conversation or start a new direct message.
              </p>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => setNewChatOpen(true)}
              >
                New Message
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* Thread Header */}
            <div
              style={{
                padding: '13px 18px',
                borderBottom: '1px solid var(--border-subtle)',
                display: 'flex',
                alignItems: 'center',
                gap: 12,
              }}
            >
              <Avatar
                user={partner}
                size={40}
                showOnline
                isOnline={onlineUserIds.includes(partner._id)}
              />
              <div>
                <div style={{ fontWeight: 700, fontSize: '0.96rem', display: 'flex', alignItems: 'center', gap: 5 }}>
                  <span>{partner.fullName}</span>
                  {partner.isVerified && <BadgeCheck size={15} color="var(--accent)" />}
                </div>
                <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                  {typingUserId === partner._id
                    ? 'Typing...'
                    : onlineUserIds.includes(partner._id)
                      ? 'Active now'
                      : `@${partner.username}`}
                </div>
              </div>
            </div>

            {/* Messages Stream */}
            <div
              style={{
                flex: 1,
                overflowY: 'auto',
                padding: 18,
                display: 'flex',
                flexDirection: 'column',
                gap: 12,
              }}
            >
              {loadingMsgs ? (
                <div style={{ color: 'var(--text-muted)', textAlign: 'center', padding: 20 }}>
                  Loading messages...
                </div>
              ) : messages.length === 0 ? (
                <div style={{ color: 'var(--text-muted)', textAlign: 'center', margin: 'auto' }}>
                  Say hello to {partner.fullName}! 👋
                </div>
              ) : (
                messages.map((msg) => {
                  const isMine = (msg.sender?._id || msg.sender) === user?._id;
                  const msgReactions = msg.reactions || [];
                  const reactionMap = msgReactions.reduce((acc, r) => {
                    acc[r.emoji] = (acc[r.emoji] || 0) + 1;
                    return acc;
                  }, {});
                  const myReaction = user
                    ? msgReactions.find((r) => (r.user?._id || r.user) === user._id)?.emoji
                    : null;

                  return (
                    <div
                      key={msg._id}
                      className="msg-row"
                      style={{ alignSelf: isMine ? 'flex-end' : 'flex-start' }}
                    >
                      <div
                        className="msg-bubble-wrap"
                        style={{ flexDirection: isMine ? 'row-reverse' : 'row' }}
                      >
                        <div
                          onDoubleClick={() => handleReactMessage(msg._id, '❤️')}
                          title="Double-click to react with ❤️"
                          style={{
                            padding: '10px 14px',
                            borderRadius: isMine ? '18px 18px 4px 18px' : '18px 18px 18px 4px',
                            background: isMine ? 'var(--accent)' : 'var(--bg-elevated)',
                            color: isMine ? '#fff' : 'var(--text-primary)',
                            border: isMine ? 'none' : '1px solid var(--border-subtle)',
                            userSelect: 'text',
                          }}
                        >
                          {msg.media?.url && (
                            <div style={{ marginBottom: msg.text ? 8 : 0 }}>
                              {msg.media.type === 'video' ? (
                                <video
                                  src={resolveMediaUrl(msg.media.url)}
                                  controls
                                  style={{ borderRadius: 10, maxHeight: 220 }}
                                />
                              ) : (
                                <img
                                  src={resolveMediaUrl(msg.media.url)}
                                  alt="Chat attachment"
                                  style={{ borderRadius: 10, maxHeight: 240 }}
                                />
                              )}
                            </div>
                          )}
                          {msg.text && (
                            <div style={{ fontSize: '0.92rem', lineHeight: 1.45, whiteSpace: 'pre-wrap' }}>
                              {msg.text}
                            </div>
                          )}
                          <div
                            style={{
                              fontSize: '0.7rem',
                              opacity: 0.72,
                              marginTop: 4,
                              textAlign: 'right',
                            }}
                          >
                            {formatTimeAgo(msg.createdAt)}
                          </div>
                        </div>

                        <div style={{ position: 'relative' }}>
                          <button
                            type="button"
                            className={`msg-react-trigger ${reactingMsgId === msg._id ? 'is-open' : ''}`}
                            onClick={() =>
                              setReactingMsgId((prev) => (prev === msg._id ? '' : msg._id))
                            }
                            aria-label="React to message"
                            title="React"
                          >
                            <SmilePlus size={14} strokeWidth={2.2} />
                          </button>

                          {reactingMsgId === msg._id && (
                            <div
                              className="card animate-in"
                              style={{
                                position: 'absolute',
                                bottom: '115%',
                                [isMine ? 'right' : 'left']: 0,
                                display: 'flex',
                                gap: 3,
                                padding: '5px 7px',
                                borderRadius: 999,
                                background: 'var(--bg-elevated)',
                                border: '1px solid var(--border-strong)',
                                zIndex: 30,
                              }}
                            >
                              {QUICK_MESSAGE_REACTIONS.map((emoji) => (
                                <button
                                  key={emoji}
                                  type="button"
                                  onClick={() => handleReactMessage(msg._id, emoji)}
                                  style={{
                                    border: 'none',
                                    background:
                                      myReaction === emoji ? 'var(--accent-soft)' : 'transparent',
                                    borderRadius: '50%',
                                    width: 28,
                                    height: 28,
                                    fontSize: '1rem',
                                  }}
                                >
                                  {emoji}
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>

                      {Object.keys(reactionMap).length > 0 && (
                        <div
                          style={{
                            display: 'flex',
                            gap: 4,
                            marginTop: -6,
                            paddingLeft: isMine ? 0 : 10,
                            paddingRight: isMine ? 10 : 0,
                            justifyContent: isMine ? 'flex-end' : 'flex-start',
                            position: 'relative',
                            zIndex: 2,
                          }}
                        >
                          {Object.entries(reactionMap).map(([emoji, count]) => (
                            <button
                              key={emoji}
                              type="button"
                              onClick={() => handleReactMessage(msg._id, emoji)}
                              className={`msg-reaction-pill ${myReaction === emoji ? 'is-mine' : ''}`}
                            >
                              <span>{emoji}</span>
                              {count > 1 && <span>{count}</span>}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
              <div ref={bottomRef} />
            </div>

            {/* Message Input */}
            <form
              onSubmit={handleSend}
              style={{
                padding: '12px 16px',
                borderTop: '1px solid var(--border-subtle)',
                display: 'flex',
                alignItems: 'center',
                gap: 8,
              }}
            >
              <label
                className="icon-btn"
                style={{ cursor: 'pointer' }}
                title="Attach photo or video"
              >
                <ImagePlus size={17} strokeWidth={2.15} />
                <input
                  type="file"
                  accept="image/*,video/*"
                  hidden
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    if (file.size > 25 * 1024 * 1024) {
                      showToast('Attachment must be 25MB or smaller.', 'error');
                      e.target.value = '';
                      return;
                    }
                    setMediaFile(file);
                    e.target.value = '';
                  }}
                />
              </label>

              <div ref={emojiContainerRef} style={{ position: 'relative' }}>
                <button
                  type="button"
                  className="icon-btn"
                  onClick={() => setEmojiPickerOpen((p) => !p)}
                  aria-label="Add emoji"
                  title="Insert emoji"
                  style={
                    emojiPickerOpen
                      ? {
                          color: 'var(--accent)',
                          borderColor: 'var(--accent)',
                          background: 'var(--accent-soft)',
                        }
                      : undefined
                  }
                >
                  <SmilePlus size={17} strokeWidth={2.15} />
                </button>

                {emojiPickerOpen && (
                  <div className="emoji-popover">
                    <div
                      style={{
                        fontSize: '0.74rem',
                        fontWeight: 700,
                        color: 'var(--text-muted)',
                        marginBottom: 6,
                        paddingLeft: 4,
                      }}
                    >
                      Pick an emoji
                    </div>
                    <div className="emoji-grid">
                      {COMPOSER_EMOJIS.map((emoji) => (
                        <button
                          key={emoji}
                          type="button"
                          className="emoji-choice-btn"
                          onClick={() => handleInsertEmoji(emoji)}
                        >
                          {emoji}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {mediaFile && (
                <span
                  style={{
                    fontSize: '0.78rem',
                    padding: '4px 8px',
                    borderRadius: 8,
                    background: 'var(--accent-soft)',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4,
                  }}
                >
                  {mediaFile.name.slice(0, 16)}
                  <button
                    type="button"
                    className="btn-ghost"
                    style={{ padding: 0 }}
                    onClick={() => setMediaFile(null)}
                  >
                    <X size={13} />
                  </button>
                </span>
              )}

              <input
                ref={inputRef}
                type="text"
                className="input-field"
                placeholder={`Message ${partner.fullName}...`}
                value={text}
                onChange={(e) => handleTypingChange(e.target.value)}
              />
              <button
                type="submit"
                className="btn btn-primary"
                disabled={sending || (!text.trim() && !mediaFile)}
                aria-label="Send message"
              >
                <Send size={17} strokeWidth={2.2} />
              </button>
            </form>
          </>
        )}
      </div>

      {/* New Chat Modal */}
      {newChatOpen && (
        <div className="modal-backdrop" onClick={() => setNewChatOpen(false)}>
          <div className="modal-panel" style={{ maxWidth: 420 }} onClick={(e) => e.stopPropagation()}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '16px 20px',
                borderBottom: '1px solid var(--border-subtle)',
              }}
            >
              <h3 style={{ margin: 0 }}>New Message</h3>
              <button type="button" className="icon-btn" onClick={() => setNewChatOpen(false)}>
                <X size={18} strokeWidth={2.2} />
              </button>
            </div>
            <div style={{ padding: 16 }}>
              <div style={{ position: 'relative', marginBottom: 12 }}>
                <Search
                  size={16}
                  color="var(--text-muted)"
                  style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)' }}
                />
                <input
                  type="search"
                  className="input-field"
                  style={{ paddingLeft: 36 }}
                  placeholder="Search user to message..."
                  value={userQuery}
                  onChange={(e) => setUserQuery(e.target.value)}
                />
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxHeight: 300, overflowY: 'auto' }}>
                {searchResults.map((person) => (
                  <button
                    key={person._id}
                    type="button"
                    className="nav-item"
                    onClick={() => startConversationWith(person._id)}
                  >
                    <Avatar user={person} size={36} />
                    <div>
                      <div style={{ fontWeight: 600, fontSize: '0.9rem', color: 'var(--text-primary)' }}>
                        {person.fullName}
                      </div>
                      <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                        @{person.username}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
