import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';

const firebaseConfig = {
  apiKey: 'AIzaSyDsAwUplm90XLCh-n60XXF1Dz37w8akcYU',
  authDomain: 'studio-3607214974-ad41a.firebaseapp.com',
  databaseURL: 'https://studio-3607214974-ad41a-default-rtdb.asia-southeast1.firebasedatabase.app',
  projectId: 'studio-3607214974-ad41a',
  storageBucket: 'studio-3607214974-ad41a.firebasestorage.app',
  messagingSenderId: '798171833576',
  appId: '1:798171833576:web:99eb4457fd8a96dc4d155d'
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
