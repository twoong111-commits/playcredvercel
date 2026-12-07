import { FormEvent, useState } from 'react';
import {
  X,
  Mail,
  Lock,
  User as UserIcon,
  Eye,
  EyeOff,
  Loader2,
  AlertCircle,
  CheckCircle2,
  LogOut,
  KeyRound,
} from 'lucide-react';
import {
  User,
  createUserWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
} from 'firebase/auth';
import { auth, facebookProvider, googleProvider } from '../lib/firebase';

type AuthMode = 'login' | 'register' | 'reset';

interface AuthModalProps {
  isOpen: boolean;
  user: User | null;
  onClose: () => void;
}

function mapFirebaseAuthError(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code)
      : '';

  switch (code) {
    case 'auth/invalid-email':
      return 'รูปแบบอีเมลไม่ถูกต้อง กรุณาตรวจสอบอีกครั้ง';
    case 'auth/user-disabled':
      return 'บัญชีนี้ถูกระงับการใช้งานชั่วคราว กรุณาติดต่อแอดมิน';
    case 'auth/user-not-found':
    case 'auth/wrong-password':
    case 'auth/invalid-credential':
      return 'อีเมลหรือรหัสผ่านไม่ถูกต้อง';
    case 'auth/email-already-in-use':
      return 'อีเมลนี้มีบัญชีอยู่แล้ว กรุณาเข้าสู่ระบบหรือกดลืมรหัสผ่าน';
    case 'auth/weak-password':
      return 'รหัสผ่านต้องมีความยาวอย่างน้อย 6 ตัวอักษร';
    case 'auth/too-many-requests':
      return 'ทำรายการถี่เกินไป กรุณารอสักครู่แล้วลองใหม่อีกครั้ง';
    case 'auth/popup-closed-by-user':
      return 'ยกเลิกการเข้าสู่ระบบก่อนเสร็จสิ้น';
    case 'auth/popup-blocked':
      return 'เบราว์เซอร์บล็อกหน้าต่างป๊อปอัป กรุณาอนุญาตป๊อปอัปแล้วลองใหม่';
    case 'auth/cancelled-popup-request':
      return 'กรุณารอสักครู่ มีหน้าต่างเข้าสู่ระบบกำลังเปิดอยู่';
    case 'auth/account-exists-with-different-credential':
      return 'อีเมลนี้เคยเชื่อมต่อกับช่องทางเข้าสู่ระบบอื่นแล้ว กรุณาเข้าสู่ระบบด้วยช่องทางเดิม';
    case 'auth/operation-not-allowed':
      return 'ช่องทางเข้าสู่ระบบนี้ยังไม่ได้เปิดใช้งานใน Firebase Console (Authentication > Sign-in method)';
    case 'auth/unauthorized-domain':
      return 'โดเมนนี้ยังไม่ได้เพิ่มใน Authorized domains ของ Firebase Authentication';
    default:
      return 'ไม่สามารถเข้าสู่ระบบได้ในขณะนี้ กรุณาลองใหม่อีกครั้ง';
  }
}

export function AuthModal({ isOpen, user, onClose }: AuthModalProps) {
  const [mode, setMode] = useState<AuthMode>('login');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  if (!isOpen) return null;

  const resetMessages = () => {
    setErrorMessage(null);
    setSuccessMessage(null);
  };

  const handleModeChange = (nextMode: AuthMode) => {
    setMode(nextMode);
    resetMessages();
  };

  const handleEmailAuthSubmit = async (e: FormEvent) => {
    e.preventDefault();
    resetMessages();

    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setErrorMessage('กรุณากรอกอีเมลของคุณ');
      return;
    }

    if (mode === 'reset') {
      setIsSubmitting(true);
      try {
        await sendPasswordResetEmail(auth, trimmedEmail);
        setSuccessMessage(
          `ส่งลิงก์สำหรับตั้งรหัสผ่านใหม่ไปที่ ${trimmedEmail} เรียบร้อยแล้ว`
        );
      } catch (err) {
        setErrorMessage(mapFirebaseAuthError(err));
      } finally {
        setIsSubmitting(false);
      }
      return;
    }

    if (password.length < 6) {
      setErrorMessage('รหัสผ่านต้องมีความยาวอย่างน้อย 6 ตัวอักษร');
      return;
    }

    if (mode === 'register') {
      if (password !== confirmPassword) {
        setErrorMessage('รหัสผ่านและการยืนยันรหัสผ่านไม่ตรงกัน');
        return;
      }
      const trimmedName = displayName.trim();
      if (!trimmedName) {
        setErrorMessage('กรุณากรอกชื่อผู้ใช้ที่ต้องการแสดง');
        return;
      }

      setIsSubmitting(true);
      try {
        const cred = await createUserWithEmailAndPassword(
          auth,
          trimmedEmail,
          password
        );
        await updateProfile(cred.user, {
          displayName: trimmedName.slice(0, 80),
        });
        void sendEmailVerification(cred.user).catch(() => {
          // Non-blocking verification email dispatch
        });
        setPassword('');
        setConfirmPassword('');
        onClose();
      } catch (err) {
        setErrorMessage(mapFirebaseAuthError(err));
      } finally {
        setIsSubmitting(false);
      }
      return;
    }

    setIsSubmitting(true);
    try {
      await signInWithEmailAndPassword(auth, trimmedEmail, password);
      setPassword('');
      onClose();
    } catch (err) {
      setErrorMessage(mapFirebaseAuthError(err));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleFacebookSignIn = async () => {
    resetMessages();
    setIsSubmitting(true);
    try {
      await signInWithPopup(auth, facebookProvider);
      onClose();
    } catch (err) {
      setErrorMessage(mapFirebaseAuthError(err));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleGoogleSignIn = async () => {
    resetMessages();
    setIsSubmitting(true);
    try {
      await signInWithPopup(auth, googleProvider);
      onClose();
    } catch (err) {
      setErrorMessage(mapFirebaseAuthError(err));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResendVerification = async () => {
    if (!user) return;
    resetMessages();
    setIsSubmitting(true);
    try {
      await sendEmailVerification(user);
      setSuccessMessage('ส่งอีเมลยืนยันบัญชีอีกครั้งเรียบร้อยแล้ว กรุณาตรวจสอบกล่องจดหมาย');
    } catch (err) {
      setErrorMessage(mapFirebaseAuthError(err));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSendPasswordResetFromProfile = async () => {
    if (!user?.email) return;
    resetMessages();
    setIsSubmitting(true);
    try {
      await sendPasswordResetEmail(auth, user.email);
      setSuccessMessage(`ส่งลิงก์ตั้งรหัสผ่านไปที่ ${user.email} แล้ว`);
    } catch (err) {
      setErrorMessage(mapFirebaseAuthError(err));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSignOut = async () => {
    resetMessages();
    setIsSubmitting(true);
    try {
      await signOut(auth);
      onClose();
    } catch (err) {
      setErrorMessage(mapFirebaseAuthError(err));
    } finally {
      setIsSubmitting(false);
    }
  };

  const primaryProviderId = user?.providerData[0]?.providerId;
  const providerLabel =
    primaryProviderId === 'facebook.com'
      ? 'เชื่อมต่อผ่าน Facebook'
      : primaryProviderId === 'google.com'
      ? 'เชื่อมต่อผ่าน Google'
      : 'บัญชีอีเมลและรหัสผ่าน';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label={user ? 'บัญชีผู้ใช้ PLAYCRED' : 'เข้าสู่ระบบหรือสมัครสมาชิก'}
    >
      <div className="w-full max-w-md bg-[#161920] border border-white/10 rounded-2xl overflow-hidden shadow-2xl">
        <div className="px-6 py-4 border-b border-white/10 flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-blue-400">บัญชีสมาชิก PLAYCRED</p>
            <h2 className="text-base font-semibold text-white mt-0.5">
              {user
                ? 'ข้อมูลบัญชีของคุณ'
                : mode === 'login'
                ? 'เข้าสู่ระบบ'
                : mode === 'register'
                ? 'สมัครสมาชิกและสร้างรหัสผ่าน'
                : 'รีเซ็ตรหัสผ่าน'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดหน้าต่างบัญชีผู้ใช้"
            className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-white/5 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5 max-h-[82vh] overflow-y-auto">
          {user ? (
            <div className="space-y-4">
              <div className="bg-[#0F1115] border border-white/10 rounded-xl p-4 flex items-center gap-3.5">
                {user.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt={user.displayName ?? 'โปรไฟล์'}
                    referrerPolicy="no-referrer"
                    className="w-12 h-12 rounded-full object-cover border border-white/15 shrink-0"
                  />
                ) : (
                  <div className="w-12 h-12 rounded-full bg-blue-600/20 border border-blue-500/30 flex items-center justify-center shrink-0">
                    <UserIcon className="w-5 h-5 text-blue-400" aria-hidden="true" />
                  </div>
                )}
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-white truncate">
                    {user.displayName || user.email?.split('@')[0] || 'สมาชิก PLAYCRED'}
                  </p>
                  {user.email && (
                    <p className="text-xs text-slate-400 truncate mt-0.5">{user.email}</p>
                  )}
                  <p className="text-[11px] text-blue-400 mt-1">{providerLabel}</p>
                </div>
              </div>

              {primaryProviderId === 'password' && !user.emailVerified && (
                <div className="bg-amber-500/10 border border-amber-500/25 rounded-xl p-4 space-y-2.5 text-xs">
                  <p className="text-amber-200 leading-relaxed">
                    อีเมลของคุณยังไม่ได้กดยืนยัน กรุณาตรวจสอบกล่องจดหมายเพื่อกดลิงก์ยืนยันบัญชี
                  </p>
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={handleResendVerification}
                    className="text-blue-400 hover:text-blue-300 font-medium underline underline-offset-4 cursor-pointer disabled:opacity-60"
                  >
                    ส่งอีเมลยืนยันอีกครั้ง
                  </button>
                </div>
              )}

              {errorMessage && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 text-xs text-rose-200 bg-rose-500/10 border border-rose-500/25 rounded-lg p-3.5"
                >
                  <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                  <span>{errorMessage}</span>
                </div>
              )}

              {successMessage && (
                <div className="flex items-start gap-2.5 text-xs text-emerald-200 bg-emerald-500/10 border border-emerald-500/25 rounded-lg p-3.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <span>{successMessage}</span>
                </div>
              )}

              <div className="space-y-2.5 pt-2">
                {user.email && (
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={handleSendPasswordResetFromProfile}
                    className="w-full py-2.5 px-4 rounded-lg bg-[#212632] hover:bg-[#2A303E] border border-white/10 text-xs font-medium text-white flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                  >
                    <KeyRound className="w-4 h-4" aria-hidden="true" />
                    <span>เปลี่ยนหรือสร้างรหัสผ่านใหม่ทางอีเมล</span>
                  </button>
                )}

                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={handleSignOut}
                  className="w-full py-2.5 px-4 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-sm font-medium text-rose-200 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  <LogOut className="w-4 h-4" aria-hidden="true" />
                  <span>ออกจากระบบ</span>
                </button>
              </div>
            </div>
          ) : (
            <>
              {mode !== 'reset' && (
                <div
                  role="tablist"
                  aria-label="เลือกรูปแบบบัญชี"
                  className="grid grid-cols-2 gap-1 p-1 bg-[#0F1115] border border-white/10 rounded-lg"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={mode === 'login'}
                    onClick={() => handleModeChange('login')}
                    className={`py-2 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                      mode === 'login'
                        ? 'bg-blue-600 text-white'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    เข้าสู่ระบบ
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={mode === 'register'}
                    onClick={() => handleModeChange('register')}
                    className={`py-2 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                      mode === 'register'
                        ? 'bg-blue-600 text-white'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    สมัครสมาชิก / สร้างรหัส
                  </button>
                </div>
              )}

              <form onSubmit={handleEmailAuthSubmit} className="space-y-4">
                {mode === 'register' && (
                  <div>
                    <label
                      htmlFor="auth-display-name"
                      className="block text-xs font-medium text-slate-300 mb-1.5"
                    >
                      ชื่อที่แสดงในระบบ
                    </label>
                    <div className="relative">
                      <UserIcon
                        className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2"
                        aria-hidden="true"
                      />
                      <input
                        id="auth-display-name"
                        type="text"
                        value={displayName}
                        onChange={(e) => setDisplayName(e.target.value)}
                        placeholder="เช่น PlayerTH"
                        maxLength={80}
                        required
                        className="w-full h-11 pl-10 pr-3.5 rounded-lg bg-[#0F1115] border border-white/15 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
                      />
                    </div>
                  </div>
                )}

                <div>
                  <label
                    htmlFor="auth-email"
                    className="block text-xs font-medium text-slate-300 mb-1.5"
                  >
                    อีเมล
                  </label>
                  <div className="relative">
                    <Mail
                      className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2"
                      aria-hidden="true"
                    />
                    <input
                      id="auth-email"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="name@example.com"
                      autoComplete="email"
                      required
                      className="w-full h-11 pl-10 pr-3.5 rounded-lg bg-[#0F1115] border border-white/15 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
                    />
                  </div>
                </div>

                {mode !== 'reset' && (
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label
                        htmlFor="auth-password"
                        className="block text-xs font-medium text-slate-300"
                      >
                        {mode === 'register' ? 'สร้างรหัสผ่าน (อย่างน้อย 6 ตัวอักษร)' : 'รหัสผ่าน'}
                      </label>
                      {mode === 'login' && (
                        <button
                          type="button"
                          onClick={() => handleModeChange('reset')}
                          className="text-xs text-blue-400 hover:text-blue-300 cursor-pointer"
                        >
                          ลืมรหัสผ่าน?
                        </button>
                      )}
                    </div>
                    <div className="relative">
                      <Lock
                        className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2"
                        aria-hidden="true"
                      />
                      <input
                        id="auth-password"
                        type={showPassword ? 'text' : 'password'}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="กรอกรหัสผ่านของคุณ"
                        autoComplete={
                          mode === 'register' ? 'new-password' : 'current-password'
                        }
                        minLength={6}
                        required
                        className="w-full h-11 pl-10 pr-10 rounded-lg bg-[#0F1115] border border-white/15 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={showPassword ? 'ซ่อนรหัสผ่าน' : 'แสดงรหัสผ่าน'}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer"
                      >
                        {showPassword ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>
                )}

                {mode === 'register' && (
                  <div>
                    <label
                      htmlFor="auth-confirm-password"
                      className="block text-xs font-medium text-slate-300 mb-1.5"
                    >
                      ยืนยันรหัสผ่านอีกครั้ง
                    </label>
                    <div className="relative">
                      <Lock
                        className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2"
                        aria-hidden="true"
                      />
                      <input
                        id="auth-confirm-password"
                        type={showPassword ? 'text' : 'password'}
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="กรอกรหัสผ่านซ้ำอีกครั้ง"
                        autoComplete="new-password"
                        minLength={6}
                        required
                        className="w-full h-11 pl-10 pr-3.5 rounded-lg bg-[#0F1115] border border-white/15 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
                      />
                    </div>
                  </div>
                )}

                {errorMessage && (
                  <div
                    role="alert"
                    className="flex items-start gap-2.5 text-xs text-rose-200 bg-rose-500/10 border border-rose-500/25 rounded-lg p-3.5"
                  >
                    <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                    <span>{errorMessage}</span>
                  </div>
                )}

                {successMessage && (
                  <div className="flex items-start gap-2.5 text-xs text-emerald-200 bg-emerald-500/10 border border-emerald-500/25 rounded-lg p-3.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                    <span>{successMessage}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full py-3 px-4 rounded-lg bg-blue-600 hover:bg-blue-500 text-sm font-semibold text-white transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  {isSubmitting && (
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  )}
                  <span>
                    {mode === 'login'
                      ? 'เข้าสู่ระบบด้วยอีเมล'
                      : mode === 'register'
                      ? 'สมัครสมาชิกและสร้างรหัสผ่าน'
                      : 'ส่งลิงก์ตั้งรหัสผ่านใหม่'}
                  </span>
                </button>

                {mode === 'reset' && (
                  <button
                    type="button"
                    onClick={() => handleModeChange('login')}
                    className="w-full text-xs text-slate-400 hover:text-white py-1 cursor-pointer"
                  >
                    กลับไปหน้าเข้าสู่ระบบ
                  </button>
                )}
              </form>

              {mode !== 'reset' && (
                <>
                  <div className="relative flex items-center py-1">
                    <div className="flex-grow border-t border-white/10" />
                    <span className="shrink-0 mx-3 text-xs text-slate-500">
                      หรือเข้าสู่ระบบด่วน
                    </span>
                    <div className="flex-grow border-t border-white/10" />
                  </div>

                  <div className="space-y-2.5">
                    <button
                      type="button"
                      disabled={isSubmitting}
                      onClick={handleFacebookSignIn}
                      className="w-full py-2.5 px-4 rounded-lg bg-[#1877F2] hover:bg-[#166FE5] text-sm font-semibold text-white transition-colors flex items-center justify-center gap-2.5 cursor-pointer disabled:opacity-60"
                    >
                      <svg
                        viewBox="0 0 24 24"
                        className="w-4 h-4 fill-current"
                        aria-hidden="true"
                      >
                        <path d="M22 12.06C22 6.5 17.52 2 12 2S2 6.5 2 12.06c0 5.02 3.66 9.18 8.44 9.94v-7.03H7.9v-2.91h2.54V9.84c0-2.52 1.49-3.91 3.78-3.91 1.1 0 2.24.2 2.24.2v2.47h-1.26c-1.24 0-1.63.77-1.63 1.57v1.89h2.78l-.44 2.91h-2.34V22c4.78-.76 8.44-4.92 8.44-9.94z" />
                      </svg>
                      <span>เข้าสู่ระบบด้วย Facebook</span>
                    </button>

                    <button
                      type="button"
                      disabled={isSubmitting}
                      onClick={handleGoogleSignIn}
                      className="w-full py-2.5 px-4 rounded-lg bg-[#212632] hover:bg-[#2A303E] border border-white/10 text-sm font-medium text-white transition-colors flex items-center justify-center gap-2.5 cursor-pointer disabled:opacity-60"
                    >
                      <svg viewBox="0 0 24 24" className="w-4 h-4" aria-hidden="true">
                        <path
                          fill="#EA4335"
                          d="M12 10.2v3.9h5.4c-.2 1.3-1.5 3.9-5.4 3.9-3.2 0-5.9-2.7-5.9-6s2.7-6 5.9-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.7 3.4 14.6 2.5 12 2.5 6.8 2.5 2.5 6.8 2.5 12s4.3 9.5 9.5 9.5c5.5 0 9.1-3.9 9.1-9.3 0-.6-.1-1.1-.2-1.6H12z"
                        />
                      </svg>
                      <span>เข้าสู่ระบบด้วย Google</span>
                    </button>
                  </div>
                </>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
