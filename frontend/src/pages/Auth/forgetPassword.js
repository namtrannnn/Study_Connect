import { useState, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Mail, KeyRound, Lock, ArrowLeft, Loader2, Eye, EyeOff, CheckCircle2 } from 'lucide-react';
import { toast } from 'react-toastify';
import { useSelector } from 'react-redux';

import Header from '../../layout/components/Header';
import bg3 from '../../assets/2076.jpg';
import bgLoginDark from '../../assets/bg-login-Photoroom.png';
import config from '../../config';
import * as UserService from '../../services/user.services';

// Bước 1: Nhập email
function StepEmail({ onNext }) {
    const [email, setEmail] = useState('');
    const [loading, setLoading] = useState(false);

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!email.trim()) return toast.warn('Vui lòng nhập email');
        setLoading(true);
        try {
            const res = await UserService.forgetPassword(email.trim().toLowerCase());
            if (res?.code === 200) {
                toast.success(res.message);
                onNext(email.trim().toLowerCase());
            } else {
                toast.error(res?.message || 'Email không tồn tại');
            }
        } catch {
            toast.error('Có lỗi xảy ra, thử lại sau');
        } finally {
            setLoading(false);
        }
    };

    return (
        <form onSubmit={handleSubmit} className="space-y-5">
            <div className="text-center space-y-1">
                <div className="flex justify-center mb-3">
                    <div className="w-14 h-14 rounded-full bg-orange-100 dark:bg-orange-500/20 flex items-center justify-center">
                        <Mail className="text-[#F25019]" size={28} />
                    </div>
                </div>
                <h2 className="text-[22px] font-bold text-slate-800 dark:text-white">Quên mật khẩu</h2>
                <p className="text-sm text-slate-500 dark:text-slate-400">
                    Nhập email tài khoản để nhận mã OTP
                </p>
            </div>

            <div>
                <label className="block text-sm font-medium mb-1.5 text-slate-700 dark:text-slate-300">Email</label>
                <div className="relative">
                    <input
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="user@gmail.com"
                        disabled={loading}
                        className="w-full px-4 py-2.5 pr-10 rounded-xl border border-slate-300 dark:border-white/15 bg-white dark:bg-white/5 text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#F25019]/50 focus:border-[#F25019] transition text-sm"
                    />
                    <Mail className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                </div>
            </div>

            <button
                type="submit"
                disabled={loading}
                className="w-full bg-[#F25019] hover:bg-orange-600 text-white font-bold py-2.5 rounded-xl flex items-center justify-center gap-2 transition disabled:opacity-60"
            >
                {loading ? <Loader2 size={18} className="animate-spin" /> : 'Gửi mã OTP'}
            </button>

            <p className="text-center text-sm text-slate-500 dark:text-slate-400">
                Nhớ mật khẩu rồi?{' '}
                <Link to={config.routes.login} className="text-[#F25019] font-semibold hover:underline">
                    Đăng nhập
                </Link>
            </p>
        </form>
    );
}

// Bước 2: Nhập OTP
function StepOtp({ email, onNext, onBack }) {
    const [otp, setOtp] = useState(['', '', '', '', '', '']);
    const [loading, setLoading] = useState(false);
    const inputsRef = useRef([]);

    const focusNext = (idx) => {
        if (idx < 5) inputsRef.current[idx + 1]?.focus();
    };

    const focusPrev = (idx) => {
        if (idx > 0) inputsRef.current[idx - 1]?.focus();
    };

    const handleKeyDown = (e, idx) => {
        if (e.key === 'Backspace') {
            e.preventDefault();
            const next = [...otp];
            if (next[idx]) {
                next[idx] = '';
                setOtp(next);
            } else {
                next[idx - 1] = '';
                setOtp(next);
                focusPrev(idx);
            }
        } else if (e.key === 'ArrowLeft') {
            focusPrev(idx);
        } else if (e.key === 'ArrowRight') {
            focusNext(idx);
        }
    };

    const handleInput = (e, idx) => {
        const val = e.target.value.replace(/\D/g, '');
        if (!val) return;
        // Nếu dán nhiều ký tự vào 1 ô
        if (val.length > 1) {
            const digits = val.slice(0, 6 - idx).split('');
            const next = [...otp];
            digits.forEach((d, i) => { next[idx + i] = d; });
            setOtp(next);
            const lastFilled = Math.min(idx + digits.length, 5);
            inputsRef.current[lastFilled]?.focus();
            return;
        }
        const next = [...otp];
        next[idx] = val;
        setOtp(next);
        focusNext(idx);
    };

    const handlePaste = (e) => {
        e.preventDefault();
        const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
        if (!pasted) return;
        const next = pasted.padEnd(6, '').split('').slice(0, 6);
        setOtp(next.map((c, i) => (i < pasted.length ? c : '')));
        const focusIdx = Math.min(pasted.length, 5);
        inputsRef.current[focusIdx]?.focus();
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        const code = otp.join('');
        if (code.length < 6) return toast.warn('Vui lòng nhập đủ 6 chữ số');
        setLoading(true);
        try {
            const res = await UserService.verifyOtp(email, code);
            if (res?.code === 200) {
                toast.success(res.message);
                onNext(res.token);
            } else {
                toast.error(res?.message || 'Mã OTP không hợp lệ');
                setOtp(['', '', '', '', '', '']);
                inputsRef.current[0]?.focus();
            }
        } catch {
            toast.error('Có lỗi xảy ra, thử lại sau');
        } finally {
            setLoading(false);
        }
    };

    const filled = otp.every((d) => d !== '');

    return (
        <form onSubmit={handleSubmit} className="space-y-5">
            <div className="text-center space-y-1">
                <div className="flex justify-center mb-3">
                    <div className="w-14 h-14 rounded-full bg-orange-100 dark:bg-orange-500/20 flex items-center justify-center">
                        <KeyRound className="text-[#F25019]" size={28} />
                    </div>
                </div>
                <h2 className="text-[22px] font-bold text-slate-800 dark:text-white">Nhập mã OTP</h2>
                <p className="text-sm text-slate-500 dark:text-slate-400">
                    Mã 6 chữ số đã được gửi đến <span className="font-semibold text-slate-700 dark:text-slate-200">{email}</span>
                </p>
                <p className="text-xs text-slate-400 dark:text-slate-500">Mã có hiệu lực trong 3 phút</p>
            </div>

            <div className="flex justify-center gap-2.5">
                {otp.map((digit, idx) => (
                    <input
                        key={idx}
                        ref={(el) => (inputsRef.current[idx] = el)}
                        type="text"
                        inputMode="numeric"
                        maxLength={6}
                        value={digit}
                        onPaste={handlePaste}
                        onInput={(e) => handleInput(e, idx)}
                        onKeyDown={(e) => handleKeyDown(e, idx)}
                        onClick={() => inputsRef.current[idx]?.select()}
                        disabled={loading}
                        className="w-11 h-12 text-center text-xl font-bold rounded-xl border-2 border-slate-300 dark:border-white/20 bg-white dark:bg-white/5 text-slate-900 dark:text-white focus:outline-none focus:border-[#F25019] focus:ring-2 focus:ring-[#F25019]/30 transition"
                    />
                ))}
            </div>

            <button
                type="submit"
                disabled={loading || !filled}
                className="w-full bg-[#F25019] hover:bg-orange-600 text-white font-bold py-2.5 rounded-xl flex items-center justify-center gap-2 transition disabled:opacity-60"
            >
                {loading ? <Loader2 size={18} className="animate-spin" /> : 'Xác nhận OTP'}
            </button>

            <button
                type="button"
                onClick={onBack}
                className="w-full flex items-center justify-center gap-1.5 text-sm text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white transition"
            >
                <ArrowLeft size={15} /> Nhập lại email
            </button>
        </form>
    );
}

// Bước 3: Đặt mật khẩu mới
function StepReset({ token, onDone }) {
    const [password, setPassword] = useState('');
    const [confirm, setConfirm] = useState('');
    const [showPw, setShowPw] = useState(false);
    const [showCf, setShowCf] = useState(false);
    const [loading, setLoading] = useState(false);

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (password.length < 6) return toast.warn('Mật khẩu ít nhất 6 ký tự');
        if (password !== confirm) return toast.warn('Mật khẩu xác nhận không khớp');
        setLoading(true);
        try {
            const res = await UserService.resetPassword(password, token);
            if (res?.code === 200) {
                toast.success('Đổi mật khẩu thành công!');
                onDone();
            } else {
                toast.error(res?.message || 'Đổi mật khẩu thất bại');
            }
        } catch {
            toast.error('Có lỗi xảy ra, thử lại sau');
        } finally {
            setLoading(false);
        }
    };

    return (
        <form onSubmit={handleSubmit} className="space-y-5">
            <div className="text-center space-y-1">
                <div className="flex justify-center mb-3">
                    <div className="w-14 h-14 rounded-full bg-orange-100 dark:bg-orange-500/20 flex items-center justify-center">
                        <Lock className="text-[#F25019]" size={28} />
                    </div>
                </div>
                <h2 className="text-[22px] font-bold text-slate-800 dark:text-white">Mật khẩu mới</h2>
                <p className="text-sm text-slate-500 dark:text-slate-400">Đặt mật khẩu mới cho tài khoản của bạn</p>
            </div>

            <div className="space-y-4">
                <div>
                    <label className="block text-sm font-medium mb-1.5 text-slate-700 dark:text-slate-300">Mật khẩu mới</label>
                    <div className="relative">
                        <input
                            type={showPw ? 'text' : 'password'}
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            placeholder="Ít nhất 6 ký tự"
                            disabled={loading}
                            className="w-full px-4 py-2.5 pr-10 rounded-xl border border-slate-300 dark:border-white/15 bg-white dark:bg-white/5 text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#F25019]/50 focus:border-[#F25019] transition text-sm"
                        />
                        <button type="button" onClick={() => setShowPw(!showPw)} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400">
                            {showPw ? <Eye size={18} /> : <EyeOff size={18} />}
                        </button>
                    </div>
                </div>

                <div>
                    <label className="block text-sm font-medium mb-1.5 text-slate-700 dark:text-slate-300">Xác nhận mật khẩu</label>
                    <div className="relative">
                        <input
                            type={showCf ? 'text' : 'password'}
                            value={confirm}
                            onChange={(e) => setConfirm(e.target.value)}
                            placeholder="Nhập lại mật khẩu"
                            disabled={loading}
                            className="w-full px-4 py-2.5 pr-10 rounded-xl border border-slate-300 dark:border-white/15 bg-white dark:bg-white/5 text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#F25019]/50 focus:border-[#F25019] transition text-sm"
                        />
                        <button type="button" onClick={() => setShowCf(!showCf)} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400">
                            {showCf ? <Eye size={18} /> : <EyeOff size={18} />}
                        </button>
                    </div>
                    {confirm && password !== confirm && (
                        <p className="text-red-500 text-xs mt-1">Mật khẩu không khớp</p>
                    )}
                </div>
            </div>

            <button
                type="submit"
                disabled={loading || !password || !confirm}
                className="w-full bg-[#F25019] hover:bg-orange-600 text-white font-bold py-2.5 rounded-xl flex items-center justify-center gap-2 transition disabled:opacity-60"
            >
                {loading ? <Loader2 size={18} className="animate-spin" /> : 'Đổi mật khẩu'}
            </button>
        </form>
    );
}

// Bước 4: Thành công
function StepSuccess() {
    return (
        <div className="text-center space-y-5">
            <div className="flex justify-center">
                <div className="w-16 h-16 rounded-full bg-green-100 dark:bg-green-500/20 flex items-center justify-center">
                    <CheckCircle2 className="text-green-500" size={36} />
                </div>
            </div>
            <div>
                <h2 className="text-[22px] font-bold text-slate-800 dark:text-white">Thành công!</h2>
                <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">Mật khẩu đã được đổi. Bạn có thể đăng nhập lại ngay.</p>
            </div>
            <Link
                to={config.routes.login}
                className="inline-block w-full bg-[#F25019] hover:bg-orange-600 text-white font-bold py-2.5 rounded-xl text-center transition"
            >
                Về trang Đăng nhập
            </Link>
        </div>
    );
}

// ── Main Component ──
const STEPS = ['email', 'otp', 'reset', 'done'];

export default function ForgetPassword() {
    const dark = useSelector((state) => state.theme?.theme);
    const navigate = useNavigate();

    const [step, setStep] = useState('email');
    const [email, setEmail] = useState('');
    const [token, setToken] = useState('');

    // Step indicators
    const stepIndex = STEPS.indexOf(step);

    return (
        <div>
            <Header />
            <div
                className="pt-12 bg-[#d9d0cb] min-h-screen w-screen flex items-center justify-center relative transition-colors duration-300"
                style={{
                    backgroundImage: dark ? `url(${bg3})` : 'none',
                    backgroundSize: 'cover',
                    backgroundPosition: 'center',
                }}
            >
                <div className="w-full max-w-sm mx-4 z-[1]">
                    {/* Progress dots */}
                    {step !== 'done' && (
                        <div className="flex justify-center gap-2 mb-6">
                            {['email', 'otp', 'reset'].map((s, i) => (
                                <div
                                    key={s}
                                    className={`h-2 rounded-full transition-all duration-300 ${
                                        i <= stepIndex - (step === 'done' ? 0 : 0)
                                            ? i < stepIndex
                                                ? 'w-6 bg-[#F25019]'
                                                : 'w-6 bg-[#F25019]'
                                            : 'w-2 bg-slate-300 dark:bg-white/20'
                                    } ${i === STEPS.indexOf(step) ? 'w-8' : ''}`}
                                />
                            ))}
                        </div>
                    )}

                    <div className="bg-[#ede6e0] dark:bg-[#3a3a3a]/80 dark:text-white/90 px-7 py-8 rounded-3xl shadow-xl">
                        {step === 'email' && (
                            <StepEmail onNext={(em) => { setEmail(em); setStep('otp'); }} />
                        )}
                        {step === 'otp' && (
                            <StepOtp
                                email={email}
                                onNext={(tk) => { setToken(tk); setStep('reset'); }}
                                onBack={() => setStep('email')}
                            />
                        )}
                        {step === 'reset' && (
                            <StepReset token={token} onDone={() => setStep('done')} />
                        )}
                        {step === 'done' && <StepSuccess />}
                    </div>
                </div>

                <img
                    src={bgLoginDark}
                    alt="decoration"
                    className="absolute right-0 bottom-0 w-[40%] h-auto object-cover hidden md:block opacity-80 dark:fly pointer-events-none"
                />
            </div>
        </div>
    );
}
