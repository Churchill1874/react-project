import React, {
  createContext,
  useState,
  useEffect,
  ReactNode,
  useRef,
  useCallback,
} from 'react';
import { Toast } from 'antd-mobile'
import { useLocation } from 'react-router-dom';
import { Client } from '@stomp/stompjs';
import SockJS from 'sockjs-client';
import useStore from '@/zustand/store';
import { serverTarget } from '@/common/api';
import { PrivateChatType } from '@/components/privatechat/api';
import { ChatRoomType } from '@components/chatroom/api';

export interface StompContextType {
  client: Client | null;
  connected: boolean;
  connectStompClient: (tokenId: string) => void;
  disconnectStompClient: () => void;
}

export const StompContext = createContext<StompContextType | null>(null);

export const StompProvider = ({ children }: { children: ReactNode }) => {
  const location = useLocation();
  const latestPathRef = useRef(location.pathname);

  const tokenId = useStore((state) => state.tokenId);
  const [client, setClient] = useState<Client | null>(null);
  const [connected, setConnected] = useState(false);
  const clientRef = useRef<Client | null>(null);

  // 添加连接状态跟踪
  const isConnectingRef = useRef(false);
  const currentTokenRef = useRef<string | null>(null);
  // 主动断开的客户端（登录/退出切换 token 时），这些客户端断开时不提示用户
  const manualClosedRef = useRef(new WeakSet<Client>());

  const pushChatMessageToMap = useStore.getState().pushChatMessageToMap;
  const updatePrivateChatList = useStore.getState().updatePrivateChatList;
  const setHasUnreadMessage = useStore.getState().setHasUnreadMessage;
  const chatRoom1List = useStore.getState().chatRoom1List;
  const setChatRoom1List = useStore.getState().setChatRoom1List;

  //评论未读标记
  const setCommentMessageUnread = useStore.getState().setCommentMessageUnread;
  //私信未读标记
  const setPrivateMessageUnread = useStore.getState().setPrivateMessageUnread;
  //系统消息未读标记
  const setSystemMessageUnread = useStore.getState().setSystemMessageUnread;

  const subscriptionRef = useRef<ReturnType<Client['subscribe']> | null>(null);
  const subscriptionSystemRef = useRef<ReturnType<Client['subscribe']> | null>(null);
  const subscriptionCommentRef = useRef<ReturnType<Client['subscribe']> | null>(null);
  const subscriptionRoomRef = useRef<ReturnType<Client['subscribe']> | null>(null);
  const subscriptionSystemTopicRef = useRef<any>(null);

  // 清理所有订阅的函数
  const unsubscribeAll = useCallback(() => {
    //console.log('StompProvider: Unsubscribing all...');

    if (subscriptionRef.current) {
      try {
        subscriptionRef.current.unsubscribe();
      } catch (error) {
        //console.error('Error unsubscribing private:', error);
      }
      subscriptionRef.current = null;
    }

    if (subscriptionSystemRef.current) {
      try {
        subscriptionSystemRef.current.unsubscribe();
      } catch (error) {
        //console.error('Error unsubscribing system:', error);
      }
      subscriptionSystemRef.current = null;
    }

    if (subscriptionSystemTopicRef.current) {
      try {
        subscriptionSystemTopicRef.current.unsubscribe();
      } catch (error) { }
      subscriptionSystemTopicRef.current = null;
    }

    if (subscriptionCommentRef.current) {
      try {
        subscriptionCommentRef.current.unsubscribe();
      } catch (error) {
        //console.error('Error unsubscribing comment:', error);
      }
      subscriptionCommentRef.current = null;
    }

    if (subscriptionRoomRef.current) {
      try {
        subscriptionRoomRef.current.unsubscribe();
      } catch (error) {
        //console.error('Error unsubscribing room:', error);
      }
      subscriptionRoomRef.current = null;
    }

    //console.log('StompProvider: All subscriptions cleared');
  }, []);

  // 断开连接的函数
  const disconnectStompClient = useCallback(() => {
    //console.log('StompProvider: Disconnecting...');

    // 清理所有订阅
    unsubscribeAll();

    // 断开客户端连接
    if (client) {
      manualClosedRef.current.add(client);
      try {
        if (client.connected || client.active) {
          client.deactivate();
        }
      } catch (error) {
        //console.error('Error deactivating client:', error);
      }
    }

    // 重置状态
    setClient(null);
    setConnected(false);
    isConnectingRef.current = false;
    currentTokenRef.current = null;

    //console.log('StompProvider: Disconnected and cleaned up');
  }, [client, unsubscribeAll]);

  const connectStompClient = useCallback((token: string) => {
    //console.log('StompProvider: Connecting with token:', token);

    // 避免重复连接
    if (isConnectingRef.current) {
      //console.log('StompProvider: Already connecting, skipping');
      return;
    }

    // 如果已经用相同token连接，跳过
    if (client && client.connected && currentTokenRef.current === token) {
      //console.log('StompProvider: Already connected with same token, skipping');
      return;
    }

    // 先断开旧连接
    if (client && (client.connected || client.active)) {
      //console.log('StompProvider: Disconnecting old connection...');
      disconnectStompClient();

      // 给一点时间让旧连接完全断开
      setTimeout(() => {
        createNewConnection(token);
      }, 100);
    } else {
      createNewConnection(token);
    }
  }, [client, disconnectStompClient]);

  const createNewConnection = (token: string) => {
    if (isConnectingRef.current) {
      //console.log('StompProvider: Already connecting, aborting');
      return;
    }

    isConnectingRef.current = true;
    currentTokenRef.current = token;

    //console.log('StompProvider: Creating new STOMP client...');

    const stompClient = new Client({
      webSocketFactory: () => new SockJS(`${serverTarget}/ws?token-id=${token}`),
      reconnectDelay: 5000,
      heartbeatIncoming: 4000,
      heartbeatOutgoing: 4000,
    });

    stompClient.onConnect = () => {
      Toast.clear(); // ← 连上后清掉断线提示，加在 onConnect 最开始
      hasConnected = true;
      clientRef.current = stompClient;

      //console.log('StompProvider: Connected successfully');
      setClient(stompClient);
      setConnected(true);
      isConnectingRef.current = false;

      // 确保在连接成功后再订阅，并且先清理旧订阅
      unsubscribeAll();

      // 私信订阅
      try {
        const privateSub = stompClient.subscribe('/user/queue/private', (message) => {
          console.log("私信原始body:", message.body);
          const msg = JSON.parse(message.body) as PrivateChatType;
          console.log("解析后的msg对象:", msg);

          console.log('收到私信，当前playerInfo:', useStore.getState().playerInfo);
          useStore.getState().pushChatMessageToMap(msg);
          useStore.getState().updatePrivateChatList(msg);

          //console.log('当前所在路由路径:', latestPathRef.current, ',对比结果:', latestPathRef.current !== '/message');
          if (latestPathRef.current !== '/message') {
            setHasUnreadMessage(true);
          }

          const messageTabKey = useStore.getState().messageTabKey;
          if (latestPathRef.current === '/message' && messageTabKey !== 'private-message') {
            setPrivateMessageUnread(true)
          }
        });
        subscriptionRef.current = privateSub;
      } catch (error) {
        //console.error('Error creating private subscription:', error);
      }

      // 系统消息订阅
      try {
        const systemSub = stompClient.subscribe('/user/queue/systemMessage', (message) => {
          //console.log("系统消息来了:", message.body);
          //console.log('当前所在路由路径:', latestPathRef.current, ',对比结果:', latestPathRef.current !== '/message');

          if (latestPathRef.current !== '/message') {
            setHasUnreadMessage(true);
            setSystemMessageUnread(true)
          }

          const messageTabKey = useStore.getState().messageTabKey;
          if (latestPathRef.current === '/message' && messageTabKey !== 'system-message') {
            setSystemMessageUnread(true)
          }
        });
        subscriptionSystemRef.current = systemSub;
      } catch (error) {
        //console.error('Error creating system subscription:', error);
      }

      // ✅ 群发（新增）
      const systemTopicSub = stompClient.subscribe('/topic/systemMessage', (message) => {
        console.log("系统群发来了:", message.body);

        const msg = JSON.parse(message.body);

        // 👉 红点
        if (latestPathRef.current !== '/message') {
          setHasUnreadMessage(true);
          setSystemMessageUnread(true)
        }

        const messageTabKey = useStore.getState().messageTabKey;
        if (latestPathRef.current === '/message' && messageTabKey !== 'system-message') {
          setSystemMessageUnread(true)
        }
        // 👉 插入列表（建议加）
        // setSystemMessageList(prev => [msg, ...(prev || [])]);
      });


      // ✅ 放这里（外面！）
      subscriptionSystemTopicRef.current = systemTopicSub;

      // 评论消息订阅
      try {
        const commentSub = stompClient.subscribe('/user/queue/commentMessage', (message) => {
          console.log("评论消息来了:", message.body);
          //console.log('当前所在路由路径:', latestPathRef.current, ',对比结果:', latestPathRef.current !== '/message');

          if (latestPathRef.current !== '/message') {
            setHasUnreadMessage(true);
            setCommentMessageUnread(true)
          }

          const messageTabKey = useStore.getState().messageTabKey;
          //console.log('messageTabKey:', messageTabKey)
          if (latestPathRef.current === '/message' && messageTabKey !== 'comment-message') {
            setCommentMessageUnread(true)
          }
        });
        subscriptionCommentRef.current = commentSub;
        //console.log('StompProvider: Comment subscription created');
      } catch (error) {
        //console.error('Error creating comment subscription:', error);
      }

      // 聊天室订阅
      try {
        const roomSub = stompClient.subscribe('/topic/room/1', (message) => {
          //console.log("聊天室1号收来消息:", message.body)

          if (chatRoom1List) {
            setChatRoom1List(prev => {
              const data = [...prev, JSON.parse(message.body) as ChatRoomType]
              return data.length > 200 ? data.slice(-200) : data;
            })
          }
        });
        subscriptionRoomRef.current = roomSub;
        //console.log('StompProvider: Room subscription created');
      } catch (error) {
        //console.error('Error creating room subscription:', error);
      }
    };

    stompClient.onStompError = (error) => {
      console.error('STOMP error:', error);
      setConnected(false);
      isConnectingRef.current = false;
    };

    // 连接意外断开（网络问题、服务端重启等）才提示；主动切换连接时不提示
    let hasConnected = false;
    stompClient.onWebSocketClose = () => {
      if (!hasConnected || manualClosedRef.current.has(stompClient)) return;
      Toast.show({ content: '连接已断开，正在重连...', duration: 0, icon: 'fail' });
    };

    stompClient.onWebSocketError = (error) => {
      console.error('WebSocket error:', error);
      console.log('设置connected为false');   // ← 加这行

      setConnected(false);
      isConnectingRef.current = false;
    };

    try {
      stompClient.activate();
      // 每2秒检查一次真实连接状态
      const timer = setInterval(() => {
        const isReallyConnected = clientRef.current?.connected ?? false;
        setConnected(isReallyConnected);
      }, 2000);

      // 存一下timer方便清理
      stompClient.onDisconnect = () => {
        clearInterval(timer);
        setConnected(false);
        isConnectingRef.current = false;
        // onDisconnect 只在主动 deactivate 时触发（如登录后切换 token），不提示
      };
      //console.log('StompProvider: Client activation initiated');
    } catch (error) {
      //console.error('Error activating STOMP client:', error);
      isConnectingRef.current = false;
    }
  };

  // 跟踪 pathname 实时更新
  useEffect(() => {
    latestPathRef.current = location.pathname;
  }, [location]);

  // ✅ 关键修复：只监听 tokenId，不包含函数依赖
  useEffect(() => {
    // console.log('StompProvider: TokenId effect triggered:', tokenId);

    const targetToken = tokenId || '1';

    // 如果已经连接到相同的token，跳过
    if (client && client.connected && currentTokenRef.current === targetToken) {
      //console.log('StompProvider: Already connected with target token, skipping');
      return;
    }

    // 连接到新的token
    connectStompClient(targetToken);
  }, [tokenId]); // ✅ 只包含 tokenId 依赖

  // 组件卸载时清理
  useEffect(() => {
    return () => {
      //console.log('StompProvider: Provider unmounting, cleaning up...');
      disconnectStompClient();
    };
  }, []); // ✅ 空依赖数组

  // ✅ 移除函数依赖，避免重新创建
  const contextValue = React.useMemo(() => ({
    client,
    connected,
    connectStompClient,
    disconnectStompClient,
  }), [client, connected]); // ✅ 只包含状态依赖

  return (
    <StompContext.Provider value={contextValue}>
      {children}
    </StompContext.Provider>
  );
};