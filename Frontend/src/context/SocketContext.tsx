import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { io, type Socket } from "socket.io-client";
import { SOCKET_URL, tryRefreshToken } from "../api/client";
import { useAuth } from "./AuthContext";

interface SocketContextValue {
  socket: Socket | null;
  connected: boolean;
}

const SocketContext = createContext<SocketContextValue>({
  socket: null,
  connected: false,
});

export function SocketProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [socket, setSocket] = useState<Socket | null>(null);
  const [connected, setConnected] = useState(false);
  const retriedAuthRef = useRef(false);

  useEffect(() => {
    if (!user) {
      setSocket(null);
      setConnected(false);
      return;
    }

    retriedAuthRef.current = false;

    const instance = io(SOCKET_URL, {
      withCredentials: true,
      autoConnect: true,
    });

    const handleConnect = () => {
      retriedAuthRef.current = false;
      setConnected(true);
    };

    const handleDisconnect = () => {
      setConnected(false);
    };

    const handleConnectError = async (err: Error) => {
      setConnected(false);
      if (
        !retriedAuthRef.current &&
        err.message.toLowerCase().includes("unauthorized")
      ) {
        retriedAuthRef.current = true;
        const refreshed = await tryRefreshToken();
        if (refreshed && instance.disconnected) {
          instance.connect();
        }
      }
    };

    instance.on("connect", handleConnect);
    instance.on("disconnect", handleDisconnect);
    instance.on("connect_error", handleConnectError);

    setSocket(instance);

    return () => {
      instance.off("connect", handleConnect);
      instance.off("disconnect", handleDisconnect);
      instance.off("connect_error", handleConnectError);
      instance.disconnect();
      setSocket(null);
      setConnected(false);
    };
  }, [user?._id]);

  return (
    <SocketContext.Provider value={{ socket, connected }}>
      {children}
    </SocketContext.Provider>
  );
}

export function useSocket() {
  return useContext(SocketContext);
}
