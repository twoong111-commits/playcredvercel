import { initializeApp } from 'firebase/app';
import {
  FacebookAuthProvider,
  GoogleAuthProvider,
  User,
  getAuth,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import { StoreOrder } from '../types/store';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

export const facebookProvider = new FacebookAuthProvider();
facebookProvider.addScope('email');
facebookProvider.addScope('public_profile');

export const googleProvider = new GoogleAuthProvider();

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
void testConnection();

type ProfileProvider = 'password' | 'facebook.com' | 'google.com' | 'other';

function resolveProviderId(user: User): ProfileProvider {
  const firstId = user.providerData[0]?.providerId;
  if (firstId === 'password' || firstId === 'facebook.com' || firstId === 'google.com') {
    return firstId;
  }
  return 'other';
}

export async function syncUserProfile(user: User): Promise<void> {
  const userPath = `users/${user.uid}`;
  const userRef = doc(db, 'users', user.uid);
  const rawName =
    user.displayName?.trim() ||
    user.email?.split('@')[0]?.trim() ||
    'สมาชิก PLAYCRED';
  const displayName = rawName.slice(0, 80);
  const email = user.email?.trim().slice(0, 160);
  const photoURL = user.photoURL?.trim().slice(0, 500);
  const provider = resolveProviderId(user);

  let existingSnap;
  try {
    existingSnap = await getDoc(userRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, userPath);
  }

  if (!existingSnap.exists()) {
    const createPayload: Record<string, unknown> = {
      uid: user.uid,
      displayName,
      provider,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (email) createPayload.email = email;
    if (photoURL) createPayload.photoURL = photoURL;

    try {
      await setDoc(userRef, createPayload);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, userPath);
    }
    return;
  }

  const updatePayload: Record<string, unknown> = {
    displayName,
    provider,
    updatedAt: serverTimestamp(),
  };
  if (email) updatePayload.email = email;
  if (photoURL) updatePayload.photoURL = photoURL;

  try {
    await updateDoc(userRef, updatePayload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, userPath);
  }
}

export async function saveOrderToFirestore(
  uid: string,
  order: StoreOrder
): Promise<void> {
  const orderPath = `users/${uid}/orders/${order.orderId}`;
  const orderRef = doc(db, 'users', uid, 'orders', order.orderId);

  const sanitizedItems = order.items.slice(0, 20).map((item) => ({
    id: item.id,
    gameId: item.gameId,
    gameName: item.gameName,
    currencyName: item.currencyName,
    packageItem: {
      id: item.packageItem.id,
      label: item.packageItem.label,
      amount: item.packageItem.amount,
      price: item.packageItem.price,
      originalPrice: item.packageItem.originalPrice,
      discountPercent: item.packageItem.discountPercent,
    },
    accountInfo: {
      uid: item.accountInfo.uid,
      ...(item.accountInfo.zoneOrServer
        ? { zoneOrServer: item.accountInfo.zoneOrServer }
        : {}),
      verifiedAt: item.accountInfo.verifiedAt,
    },
    quantity: item.quantity,
  }));

  const payload: Record<string, unknown> = {
    orderId: order.orderId,
    ownerUid: uid,
    createdAtText: order.createdAt.slice(0, 64),
    items: sanitizedItems,
    paymentMethodId: order.paymentMethod.id,
    paymentMethodName: order.paymentMethod.name.slice(0, 60),
    subtotal: order.subtotal,
    discount: order.discount,
    total: order.total,
    status: order.status,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (order.promoCodeApplied) {
    payload.promoCodeApplied = order.promoCodeApplied.slice(0, 32);
  }
  if (order.voucherPin) {
    payload.voucherPin = order.voucherPin.slice(0, 40);
  }

  try {
    await setDoc(orderRef, payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, orderPath);
  }
}

export async function markOrderDeliveredInFirestore(
  uid: string,
  orderId: string,
  voucherPin?: string
): Promise<void> {
  const orderPath = `users/${uid}/orders/${orderId}`;
  const orderRef = doc(db, 'users', uid, 'orders', orderId);

  const payload: Record<string, unknown> = {
    status: 'delivered',
    updatedAt: serverTimestamp(),
  };
  if (voucherPin) {
    payload.voucherPin = voucherPin.slice(0, 40);
  }

  try {
    await updateDoc(orderRef, payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, orderPath);
  }
}

export async function fetchUserOrders(uid: string): Promise<StoreOrder[]> {
  const ordersPath = `users/${uid}/orders`;
  try {
    const q = query(
      collection(db, 'users', uid, 'orders'),
      orderBy('createdAt', 'desc'),
      limit(25)
    );
    const snapshot = await getDocs(q);
    return snapshot.docs.map((docSnap) => {
      const data = docSnap.data();
      return {
        orderId: String(data.orderId ?? docSnap.id),
        createdAt: String(data.createdAtText ?? ''),
        items: Array.isArray(data.items) ? data.items : [],
        paymentMethod: {
          id: data.paymentMethodId === 'truemoney' ? 'truemoney' : 'promptpay',
          name: String(data.paymentMethodName ?? 'PromptPay QR'),
          subtitle:
            data.paymentMethodId === 'truemoney'
              ? 'หักยอดผ่านทรูมันนี่ วอลเล็ท'
              : 'สแกนจ่ายผ่านแอปธนาคารทุกแห่ง',
          feeText: 'ฟรีค่าธรรมเนียม',
        },
        subtotal: Number(data.subtotal ?? 0),
        discount: Number(data.discount ?? 0),
        total: Number(data.total ?? 0),
        promoCodeApplied:
          typeof data.promoCodeApplied === 'string'
            ? data.promoCodeApplied
            : undefined,
        status: data.status === 'delivered' ? 'delivered' : 'processing',
        voucherPin:
          typeof data.voucherPin === 'string' ? data.voucherPin : undefined,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, ordersPath);
  }
}
