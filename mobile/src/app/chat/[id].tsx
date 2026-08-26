import React, { useState, useEffect, useRef } from 'react';
import { View, Text, TextInput, TouchableOpacity, FlatList, KeyboardAvoidingView, Platform, StyleSheet } from 'react-native';
import { useLocalSearchParams, Stack } from 'expo-router';
import { io } from 'socket.io-client';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { Ionicons } from '@expo/vector-icons';

const API_URL = process.env.EXPO_PUBLIC_API_URL || "http://10.0.2.2:5000";

export default function ChatScreen() {
  const { id: shipmentId } = useLocalSearchParams();
  const { user, token } = useAuth();
  
  const [messages, setMessages] = useState([]);
  const [newMessage, setNewMessage] = useState('');
  const [loading, setLoading] = useState(true);
  
  const socketRef = useRef(null);
  const flatListRef = useRef(null);

  useEffect(() => {
    const fetchMessages = async () => {
      try {
        const { data } = await api.get(`/chat/${shipmentId}`);
        setMessages(data.messages);
      } catch (err) {
        console.error('Failed to fetch messages', err);
      } finally {
        setLoading(false);
      }
    };
    
    fetchMessages();

    // Init socket
    const socketUrl = API_URL.replace('/api', '');
    const socket = io(socketUrl, {
      auth: { token }
    });
    socketRef.current = socket;

    socket.emit('join-chat', shipmentId);
    
    socket.on('new-message', (msg) => {
      setMessages(prev => [...prev, msg]);
    });

    return () => {
      socket.emit('leave-chat', shipmentId);
      socket.disconnect();
    };
  }, [shipmentId, token]);

  const handleSend = async () => {
    if (!newMessage.trim()) return;
    
    try {
      await api.post(`/chat/${shipmentId}`, { content: newMessage });
      setNewMessage('');
    } catch (err) {
      console.error('Failed to send message', err);
    }
  };

  const renderMessage = ({ item }) => {
    const isMine = item.sender?._id === user?.id;
    return (
      <View style={[styles.messageWrapper, isMine ? styles.messageMine : styles.messageTheirs]}>
        {!isMine && (
          <Text style={styles.senderName}>{item.sender?.name} ({item.sender?.role})</Text>
        )}
        <View style={[styles.bubble, isMine ? styles.bubbleMine : styles.bubbleTheirs]}>
          <Text style={[styles.messageText, isMine ? styles.textMine : styles.textTheirs]}>
            {item.content}
          </Text>
        </View>
        <Text style={styles.timeText}>
          {new Date(item.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
        </Text>
      </View>
    );
  };

  return (
    <KeyboardAvoidingView 
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}
    >
      <Stack.Screen options={{ title: 'Chat', headerBackTitleVisible: false }} />
      
      <FlatList
        ref={flatListRef}
        data={messages}
        keyExtractor={item => item._id}
        renderItem={renderMessage}
        contentContainerStyle={styles.listContainer}
        onContentSizeChange={() => flatListRef.current?.scrollToEnd({ animated: true })}
        onLayout={() => flatListRef.current?.scrollToEnd({ animated: true })}
        ListEmptyComponent={
          !loading && <Text style={styles.emptyText}>No messages yet. Say hello!</Text>
        }
      />
      
      <View style={styles.inputContainer}>
        <TextInput
          style={styles.input}
          placeholder="Type a message..."
          value={newMessage}
          onChangeText={setNewMessage}
          multiline
        />
        <TouchableOpacity 
          style={[styles.sendButton, !newMessage.trim() && styles.sendButtonDisabled]}
          onPress={handleSend}
          disabled={!newMessage.trim()}
        >
          <Ionicons name="send" size={18} color="#0D3B2E" />
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F7F9F8',
  },
  listContainer: {
    padding: 16,
    flexGrow: 1,
    justifyContent: 'flex-end',
  },
  messageWrapper: {
    marginVertical: 4,
    maxWidth: '85%',
  },
  messageMine: {
    alignSelf: 'flex-end',
  },
  messageTheirs: {
    alignSelf: 'flex-start',
  },
  senderName: {
    fontSize: 10,
    color: '#5B7A70',
    marginBottom: 2,
    marginLeft: 4,
  },
  bubble: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 20,
  },
  bubbleMine: {
    backgroundColor: '#C5F0A4',
    borderTopRightRadius: 4,
  },
  bubbleTheirs: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: 'rgba(13, 59, 46, 0.1)',
    borderTopLeftRadius: 4,
  },
  messageText: {
    fontSize: 14,
    lineHeight: 20,
  },
  textMine: {
    color: '#0D3B2E',
  },
  textTheirs: {
    color: '#0D3B2E',
  },
  timeText: {
    fontSize: 9,
    color: '#5B7A70',
    marginTop: 2,
    alignSelf: 'flex-end',
    marginRight: 4,
  },
  emptyText: {
    textAlign: 'center',
    color: '#5B7A70',
    fontSize: 12,
    marginTop: 20,
  },
  inputContainer: {
    flexDirection: 'row',
    padding: 12,
    paddingBottom: Platform.OS === 'ios' ? 24 : 12,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderColor: 'rgba(13, 59, 46, 0.1)',
    alignItems: 'center',
  },
  input: {
    flex: 1,
    backgroundColor: '#F7F9F8',
    borderWidth: 1,
    borderColor: 'rgba(13, 59, 46, 0.15)',
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 10,
    maxHeight: 100,
    fontSize: 14,
    color: '#0D3B2E',
  },
  sendButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#C5F0A4',
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: 8,
  },
  sendButtonDisabled: {
    opacity: 0.5,
  },
});
