import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut, onAuthStateChanged } from 'firebase/auth';
import { getFirestore, doc, getDocFromServer, collection, query, where, getDocs, setDoc, deleteDoc } from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import { ChatSession } from '../types';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

// Test Connection
async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if(error instanceof Error && error.message.includes('the client is offline')) {
      console.error("Please check your Firebase configuration.");
    }
  }
}
testConnection();

export const googleProvider = new GoogleAuthProvider();

export const signInWithGoogle = async () => {
    try {
        await signInWithPopup(auth, googleProvider);
    } catch (error) {
        console.error("Error signing in with Google:", error);
    }
};

export const logout = async () => {
    try {
        await signOut(auth);
    } catch (error) {
        console.error("Error signing out:", error);
    }
};

enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: any
}

function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
    },
    operationType,
    path
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export const saveSessionToFirebase = async (userId: string, session: ChatSession) => {
    const path = `users/${userId}/sessions`;
    try {
        let messagesString = JSON.stringify(session.messages);
        
        // Prevent Firestore size limits
        if (messagesString.length > 500000) { 
            messagesString = messagesString.replace(
              /data:image\/[^;]+;base64,[A-Za-z0-9+/=]{50000,}/g, 
              "data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIxMDAlIiBoZWlnaHQ9IjEwMCUiPjxyZWN0IHdpZHRoPSIxMDAlIiBoZWlnaHQ9IjEwMCUiIGZpbGw9IiNlNWU3ZWIiIC8+PHRleHQgeD0iNTAlIiB5PSI1MCUiIGRvbWluYW50LWJhc2VsaW5lPSJtaWRkbGUiIHRleHQtYW5jaG9yPSJtaWRkbGUiIGZpbGw9IiM5Y2EzYWYiIGZvbnQtZmFtaWx5PSJzYW5zLXNlcmlmIiBmb250LXNpemU9IjE0cHgiPkltYWdlIHJlbW92ZWQgdG8gc2F2ZSBzcGFjZTwvdGV4dD48L3N2Zz4="
            );
        }

        if (messagesString.length > 950000) {
            const trimmedMessages = [...session.messages].slice(-50);
            messagesString = JSON.stringify(trimmedMessages);
        }
        
        const payload: any = {
            id: session.id,
            title: session.title,
            userId,
            createdAt: session.createdAt.getTime(),
            updatedAt: Date.now(),
            messages: messagesString
        };
        
        if (typeof session.isPinned === 'boolean') {
             payload.isPinned = session.isPinned;
        }

        await setDoc(doc(db, path, session.id), payload);
    } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, path);
    }
}

export const loadSessionsFromFirebase = async (userId: string): Promise<ChatSession[]> => {
    const path = `users/${userId}/sessions`;
    try {
        const q = query(collection(db, path), where("userId", "==", userId));
        const querySnapshot = await getDocs(q);
        const sessions: ChatSession[] = [];
        querySnapshot.forEach((doc) => {
            const data = doc.data();
            sessions.push({
                ...data,
                id: doc.id,
                createdAt: new Date(data.createdAt),
                messages: typeof data.messages === 'string' ? JSON.parse(data.messages) : data.messages,
            } as ChatSession);
        });
        return sessions.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
    } catch (error) {
        handleFirestoreError(error, OperationType.LIST, path);
        return [];
    }
}

export const deleteSessionFromFirebase = async (userId: string, sessionId: string) => {
    const path = `users/${userId}/sessions`;
    try {
        await deleteDoc(doc(db, path, sessionId));
    } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, path);
    }
}
