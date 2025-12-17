"use client";

import { useEffect, useState, useRef } from "react";
import { useSelector, useDispatch } from "react-redux";
import { RootState } from "@/store/store";
import { setCredentials } from "@/store/feature/auth/authSlice";
import { io, Socket } from "socket.io-client";
import { Send, Users, MessageCircle } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import Image from "next/image";

interface Message {
  _id?: string;
  sender: string;
  receiver: string;
  message: string;
  createdAt: string;
  senderName?: string;
  senderAvatar?: string;
}

interface UserListItem {
  _id: string;
  name: string;
  avatar?: string;
  role: string;
}

export default function ChatPage() {
  const dispatch = useDispatch();
  const { user, isAuthenticated } = useSelector((state: RootState) => state.auth);
  const [socket, setSocket] = useState<Socket | null>(null);
  const [activeTab, setActiveTab] = useState<"students" | "teachers">("students");
  const [userList, setUserList] = useState<UserListItem[]>([]);
  const [selectedUser, setSelectedUser] = useState<UserListItem | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [newMessage, setNewMessage] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  // Hard lock page scroll while on chat page
  useEffect(() => {
    const prevHtmlOverflow = document.documentElement.style.overflow;
    const prevBodyOverflow = document.body.style.overflow;
    const prevHtmlOverscroll = (document.documentElement.style as any).overscrollBehavior;
    const prevBodyOverscroll = (document.body.style as any).overscrollBehavior;

    document.documentElement.style.overflow = "hidden";
    document.body.style.overflow = "hidden";
    (document.documentElement.style as any).overscrollBehavior = "none";
    (document.body.style as any).overscrollBehavior = "none";

    return () => {
      document.documentElement.style.overflow = prevHtmlOverflow;
      document.body.style.overflow = prevBodyOverflow;
      (document.documentElement.style as any).overscrollBehavior = prevHtmlOverscroll;
      (document.body.style as any).overscrollBehavior = prevBodyOverscroll;
    };
  }, []);

  // Auto-scroll to latest message
  useEffect(() => {
    if (!selectedUser) return;
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, selectedUser?._id]);

  // ✅ Load from localStorage on mount
  useEffect(() => {
    const storedUser = localStorage.getItem("authUser");
    const storedToken = localStorage.getItem("authToken");

    if (storedUser && storedToken && !isAuthenticated) {
      dispatch(
        setCredentials({
          user: JSON.parse(storedUser),
          token: storedToken,
        })
      );
    }
    setIsLoading(false);
  }, [dispatch, isAuthenticated]);

  // Initialize socket connection - ONCE
  useEffect(() => {
    if (!user) return;
    
    const newSocket = io("http://localhost:8080", {
      auth: { userId: user._id },
      reconnection: true,
      withCredentials: true,
    });

    newSocket.on("connect", () => {
      // Fallback for older server logic (safe to keep)
      newSocket.emit("authenticate", user._id);
    });

    newSocket.on("receiveMessage", (message: Message) => {
      setMessages((prev) => {
        const exists = prev.some(m => m._id === message._id);
        if (exists) return prev;
        return [...prev, message];
      });
    });

    setSocket(newSocket);

    return () => {
      newSocket.off("receiveMessage");
      newSocket.disconnect();
    };
  }, [user]);

  // Fetch users based on active tab
  useEffect(() => {
    const fetchUsers = async () => {
      if (!user) return;
      
      try {
        const endpoint = activeTab === "students" 
          ? "http://localhost:8080/api/students" 
          : "http://localhost:8080/api/teachers";
        
        const response = await fetch(endpoint, {
          credentials: "include",
        });
        
        if (!response.ok) {
          return;
        }
        
        const data = await response.json();
        
        if (data.success) {
          const users = data.data.students || data.data.teachers || [];
          // Map to include user data
          const mappedUsers = users.map((item: any) => ({
            _id: item.user?._id || item._id,
            name: item.user?.name || item.name,
            avatar: item.user?.avatar || item.avatar,
            role: activeTab === "students" ? "student" : "teacher"
          }));
          setUserList(mappedUsers.filter((u: UserListItem) => u._id !== user._id));
        }
      } catch (error) {
      }
    };

    fetchUsers();
  }, [activeTab, user]);

  // Fetch messages when user is selected
  useEffect(() => {
    if (!selectedUser) return;

    const fetchMessages = async () => {
      try {
        const response = await fetch(
          `http://localhost:8080/api/messages/${selectedUser._id}`,
          { credentials: "include" }
        );
        const data = await response.json();
        
        if (data.success) {
          setMessages(data.data.messages || []);
        }
      } catch (error) {
      }
    };

    fetchMessages();
  }, [selectedUser]);

  const sendMessage = async () => {
    if (!newMessage.trim() || !selectedUser || !socket) {
      return;
    }

    const messageData = {
      senderId: user._id,
      receiverId: selectedUser._id,
      message: newMessage,
    };

    // Clear input
    const messageText = newMessage;
    setNewMessage("");

    try {
      const response = await fetch("http://localhost:8080/api/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(messageData),
      });

      const data = await response.json();
      
      if (data.success) {
        const savedMessage = data.data.message;
        
        // Add to local messages immediately
        const newMsg: Message = {
          _id: savedMessage._id,
          sender: savedMessage.sender,
          receiver: savedMessage.receiver,
          message: savedMessage.message,
          createdAt: savedMessage.createdAt,
        };
        
        setMessages((prev) => [...prev, newMsg]);
        
        // Emit via socket for receiver
        if (socket.connected) {
          socket.emit("sendMessage", {
            ...newMsg,
            receiverId: selectedUser._id,
          });
        }
      } else {
        setNewMessage(messageText);
      }
    } catch (error) {
      setNewMessage(messageText);
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p className="text-xl">Loading...</p>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p className="text-xl">Please login to access chat</p>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 overflow-hidden bg-linear-to-br from-blue-50 to-purple-50 pt-20 px-4">
      <div className="container mx-auto max-w-7xl h-full flex flex-col min-h-0">
        <h1 className="text-4xl font-bold text-center mb-6">Chat</h1>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 flex-1 min-h-0">
          {/* User List Sidebar */}
          <Card className="md:col-span-1 overflow-hidden flex flex-col min-h-0">
            <CardHeader className="bg-linear-to-r from-blue-600 to-purple-600 text-white">
              <CardTitle className="flex items-center gap-2">
                <Users className="w-5 h-5" />
                Contacts
              </CardTitle>
            </CardHeader>
            <CardContent className="p-0 flex-1 min-h-0 flex flex-col">
              <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as "students" | "teachers")} className="w-full">
                <TabsList className="grid w-full grid-cols-2">
                  <TabsTrigger value="students">Students</TabsTrigger>
                  <TabsTrigger value="teachers">Teachers</TabsTrigger>
                </TabsList>
                
                <TabsContent value={activeTab} className="mt-0">
                  <div className="overflow-y-auto">
                    {userList.map((listUser) => (
                      <div
                        key={listUser._id}
                        onClick={() => setSelectedUser(listUser)}
                        className={`flex items-center gap-3 p-4 cursor-pointer hover:bg-gray-100 transition ${
                          selectedUser?._id === listUser._id ? "bg-blue-50 border-l-4 border-blue-600" : ""
                        }`}
                      >
                        <Image
                          src={listUser.avatar || "/logo.png"}
                          alt={listUser.name || "User avatar"}
                          width={40}
                          height={40}
                          className="rounded-full object-cover"
                        />
                        <div>
                          <p className="font-semibold">{listUser.name}</p>
                          <p className="text-xs text-gray-500 capitalize">{listUser.role}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </TabsContent>
              </Tabs>
            </CardContent>
          </Card>

          {/* Chat Area */}
          <Card className="md:col-span-2 flex flex-col min-h-0">
            {selectedUser ? (
              <>
                <CardHeader className="bg-linear-to-r from-blue-600 to-purple-600 text-white">
                  <div className="flex items-center gap-3">
                    <Image
                      src={selectedUser.avatar || "/logo.png"}
                      alt={selectedUser.name || "User avatar"}
                      width={40}
                      height={40}
                      className="rounded-full object-cover"
                    />
                    <div>
                      <CardTitle>{selectedUser.name}</CardTitle>
                      <p className="text-xs capitalize">{selectedUser.role}</p>
                    </div>
                  </div>
                </CardHeader>

                <CardContent className="flex-1 min-h-0 overflow-y-auto p-4 space-y-4 bg-gray-50">
                  {messages
                    .filter(msg => 
                      (msg.sender === user._id && msg.receiver === selectedUser._id) ||
                      (msg.sender === selectedUser._id && msg.receiver === user._id)
                    )
                    .map((msg, idx) => {
                    const isMe = msg.sender === user._id;
                    return (
                      <div
                        key={idx}
                        className={`flex ${isMe ? "justify-end" : "justify-start"}`}
                      >
                        <div
                          className={`max-w-xs px-4 py-2 rounded-lg ${
                            isMe
                              ? "bg-blue-600 text-white rounded-br-none"
                              : "bg-white text-gray-800 rounded-bl-none shadow"
                          }`}
                        >
                          <p>{msg.message}</p>
                          <p className={`text-xs mt-1 ${isMe ? "text-blue-200" : "text-gray-500"}`}>
                            {new Date(msg.createdAt).toLocaleTimeString([], {
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                  <div ref={messagesEndRef} />
                </CardContent>

                {/* Message Input */}
                <div className="p-4 border-t bg-white">
                  <div className="flex gap-2">
                    <input
                      type="text"
                      placeholder="Type a message..."
                      value={newMessage}
                      onChange={(e) => setNewMessage(e.target.value)}
                      onKeyPress={(e) => e.key === "Enter" && sendMessage()}
                      className="flex-1 px-4 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                    <Button onClick={sendMessage} className="bg-blue-600 hover:bg-blue-700">
                      <Send className="w-5 h-5" />
                    </Button>
                  </div>
                </div>
              </>
            ) : (
              <div className="flex-1 flex items-center justify-center text-gray-500">
                <div className="text-center">
                  <MessageCircle className="w-16 h-16 mx-auto mb-4 text-gray-300" />
                  <p>Select a user to start chatting</p>
                </div>
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
