import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSelector, useDispatch } from 'react-redux';
import { Eye, EyeOff, Loader2, Mail, User as UserIcon, Sun, Moon, ArrowLeft, KeyRound, Lock, CheckCircle2 } from 'lucide-react';
import { useForm } from 'react-hook-form';
import * as yup from 'yup';
import { yupResolver } from '@hookform/resolvers/yup';
import { toast } from 'react-toastify';
import Cookies from 'js-cookie';
import { useGoogleLogin } from '@react-oauth/google';

import { LOGIN } from '../../redux/userSlice';
import { TOGGLE_THEME } from '../../redux/themeSlice';
import * as UserService from '../../services/user.services';
import config from '../../config';

import logo from '../../assets/nexus-logo.png';
import bgHome1 from '../../assets/bg-home-1.png';
import bgHome2 from '../../assets/bg-home-2.png';
import earth from '../../assets/bg-home-earth.jpg';
import darkBackground from '../../assets/bg-home-dark.jpg';
import iconGG from '../../assets/icon-gg.png';

// Validation Schema cho Đăng nhập
const loginSchema = yup.object({
    email: yup.string().email('Email không hợp lệ').required('Vui lòng nhập email'),
    password: yup.string().min(6, 'Mật khẩu ít nhất 6 ký tự').required('Vui lòng nhập mật khẩu'),
});

// Validation Schema cho Đăng ký
const registerSchema = yup.object({
    fullName: yup.string().required('Vui lòng nhập họ và tên'),
    email: yup.string().email('Email không hợp lệ').required('Vui lòng nhập email'),
    password: yup.string().min(8, 'Mật khẩu ít nhất 8 ký tự').required('Vui lòng nhập mật khẩu'),
    rePassword: yup
        .string()
        .oneOf([yup.ref('password'), null], 'Mật khẩu xác nhận không khớp')
        .required('Vui lòng xác nhận mật khẩu'),
});

// Component nhập mật khẩu mới (tách riêng để dùng useState nội bộ)
function ResetPasswordForm({ loading, onSubmit }) {
    const [newPw, setNewPw] = useState('');
    const [confirmPw, setConfirmPw] = useState('');
    const [showNew, setShowNew] = useState(false);
    const [showConfirm, setShowConfirm] = useState(false);

    return (
        <div className="space-y-5">
            <div className="text-center">
                <div className="flex justify-center mb-3">
                    <div className="w-12 h-12 rounded-full bg-orange-100 dark:bg-orange-500/15 flex items-center justify-center">
                        <Lock className="text-orange-500" size={24} />
                    </div>
                </div>
                <h2 className="text-xl font-bold text-gray-900 dark:text-white">Mật khẩu mới</h2>
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">Đặt mật khẩu mới cho tài khoản</p>
            </div>
            <div>
                <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">Mật khẩu mới</label>
                <div className="relative flex items-center">
                    <input type={showNew ? 'text' : 'password'} value={newPw} onChange={(e) => setNewPw(e.target.value)}
                        placeholder="Ít nhất 6 ký tự" disabled={loading}
                        className="w-full h-11 px-4 pr-10 rounded-xl bg-gray-50 dark:bg-[#18191a] border border-gray-200 dark:border-white/10 text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-orange-500/50 transition-all" />
                    <button type="button" onClick={() => setShowNew(!showNew)} className="absolute right-3 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200">
                        {showNew ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                </div>
            </div>
            <div>
                <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">Xác nhận mật khẩu</label>
                <div className="relative flex items-center">
                    <input type={showConfirm ? 'text' : 'password'} value={confirmPw} onChange={(e) => setConfirmPw(e.target.value)}
                        placeholder="Nhập lại mật khẩu" disabled={loading}
                        className="w-full h-11 px-4 pr-10 rounded-xl bg-gray-50 dark:bg-[#18191a] border border-gray-200 dark:border-white/10 text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-orange-500/50 transition-all" />
                    <button type="button" onClick={() => setShowConfirm(!showConfirm)} className="absolute right-3 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200">
                        {showConfirm ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                </div>
                {confirmPw && newPw !== confirmPw && (
                    <p className="text-xs text-red-500 mt-1">Mật khẩu không khớp</p>
                )}
            </div>
            <button type="button" disabled={loading || !newPw || !confirmPw}
                onClick={() => onSubmit(newPw, confirmPw)}
                className="w-full h-11 bg-gray-100 hover:bg-gray-200 text-gray-900 dark:bg-blue-600 dark:hover:bg-blue-700 dark:text-white font-semibold rounded-xl border border-gray-300 dark:border-transparent shadow-sm flex items-center justify-center gap-2 transition-all active:scale-[0.98] disabled:opacity-70">
                {loading ? <Loader2 size={18} className="animate-spin" /> : 'Đổi mật khẩu'}
            </button>
        </div>
    );
}

const Home = () => {
    const navigate = useNavigate();
    const dispatch = useDispatch();
    const dark = useSelector((state) => state.theme?.theme);

    // Chuyển đổi giao diện sáng / tối
    useEffect(() => {
        if (dark === 'dark') {
            document.documentElement.classList.add('dark');
        } else {
            document.documentElement.classList.remove('dark');
        }
    }, [dark]);

    const handleToggleTheme = () => {
        const newTheme = dark === 'dark' ? null : 'dark';
        dispatch(TOGGLE_THEME(newTheme));
    };

    // Chế độ auth: 'login' | 'register' | 'forget' | 'otp' | 'reset' | 'done'
    const [authMode, setAuthMode] = useState('login');
    const [loading, setLoading] = useState(false);

    // Forget password state
    const [forgetEmail, setForgetEmail] = useState('');
    const [forgetToken, setForgetToken] = useState('');
    const [otp, setOtp] = useState('');
    const otpRefs = useRef([]);
    const otpValueRef = useRef(['', '', '', '', '', '']);

    // Ẩn / hiện mật khẩu
    const [showLoginPassword, setShowLoginPassword] = useState(false);
    const [showRegPassword, setShowRegPassword] = useState(false);
    const [showRegRePassword, setShowRegRePassword] = useState(false);

    // Nếu đã có token đăng nhập thì chuyển thẳng vào trang chủ Dashboard
    useEffect(() => {
        const token = Cookies.get('accessToken');
        if (token) {
            navigate(config.routes.dashboard);
        }
    }, [navigate]);

    // Form Đăng nhập
    const {
        register: registerLogin,
        handleSubmit: handleLoginSubmit,
        formState: { errors: loginErrors },
    } = useForm({
        resolver: yupResolver(loginSchema),
    });

    // Form Đăng ký
    const {
        register: registerReg,
        handleSubmit: handleRegisterSubmit,
        formState: { errors: regErrors },
        reset: resetRegForm,
    } = useForm({
        resolver: yupResolver(registerSchema),
    });

    // Xử lý gửi Đăng nhập
    const onLogin = async (data) => {
        setLoading(true);
        try {
            const res = await UserService.login(data);
            if (res?.code === 200) {
                Cookies.set('accessToken', res.token, {
                    expires: 7,
                    path: '/',
                });
                dispatch(LOGIN(res.user));
                toast.success(res.message || 'Đăng nhập thành công!');
                navigate(config.routes.dashboard);
            } else {
                toast.error(res?.message || 'Đăng nhập thất bại!');
            }
        } catch (error) {
            toast.error(error?.message || 'Lỗi kết nối máy chủ!');
        } finally {
            setLoading(false);
        }
    };

    // Xử lý gửi Đăng ký
    const onRegister = async (data) => {
        setLoading(true);
        try {
            const { rePassword, ...submitData } = data;
            const res = await UserService.register(submitData);
            if (res?.code === 200) {
                toast.success(res.message || 'Đăng ký thành công! Vui lòng đăng nhập.');
                resetRegForm();
                setAuthMode('login');
            } else {
                toast.error(res?.message || 'Đăng ký thất bại!');
            }
        } catch (error) {
            toast.error(error?.message || 'Lỗi kết nối máy chủ!');
        } finally {
            setLoading(false);
        }
    };

    // Xử lý Quên mật khẩu - Bước 1: gửi OTP
    const onSendOtp = async (e) => {
        e.preventDefault();
        if (!forgetEmail.trim()) return toast.warn('Vui lòng nhập email');
        setLoading(true);
        try {
            const res = await UserService.forgetPassword(forgetEmail.trim().toLowerCase());
            if (res?.code === 200) {
                toast.success(res.message);
                setOtp('');
                setAuthMode('otp');
            } else {
                toast.error(res?.message || 'Email không tồn tại');
            }
        } catch {
            toast.error('Có lỗi xảy ra, thử lại sau');
        } finally {
            setLoading(false);
        }
    };

    // Xử lý Quên mật khẩu - Bước 2: xác thực OTP
    const onVerifyOtp = async (e) => {
        e.preventDefault();
        if (otp.length < 6) return toast.warn('Vui lòng nhập đủ 6 chữ số');
        setLoading(true);
        try {
            const res = await UserService.verifyOtp(forgetEmail.trim().toLowerCase(), otp);
            if (res?.code === 200) {
                toast.success(res.message);
                setForgetToken(res.token);
                setAuthMode('reset');
            } else {
                toast.error(res?.message || 'Mã OTP không hợp lệ');
                setOtp('');
            }
        } catch {
            toast.error('Có lỗi xảy ra, thử lại sau');
        } finally {
            setLoading(false);
        }
    };

    // Xử lý Quên mật khẩu - Bước 3: đặt mật khẩu mới
    const onResetPassword = async (newPw, confirmPw) => {
        if (newPw.length < 6) return toast.warn('Mật khẩu ít nhất 6 ký tự');
        if (newPw !== confirmPw) return toast.warn('Mật khẩu xác nhận không khớp');
        setLoading(true);
        try {
            const res = await UserService.resetPassword(newPw, forgetToken);
            if (res?.code === 200) {
                toast.success('Đổi mật khẩu thành công!');
                setAuthMode('done');
            } else {
                toast.error(res?.message || 'Đổi mật khẩu thất bại');
            }
        } catch {
            toast.error('Có lỗi xảy ra, thử lại sau');
        } finally {
            setLoading(false);
        }
    };

    // OTP input handler - 1 input duy nhất
    const handleOtpChange = (e) => {
        const val = e.target.value.replace(/\D/g, '').slice(0, 6);
        setOtp(val);
    };

    // Xử lý Đăng nhập bằng Google
    const handleGoogleLogin = useGoogleLogin({
        onSuccess: async (tokenResponse) => {
            setLoading(true);
            try {
                const res = await UserService.googleLogin(tokenResponse.access_token);
                if (res?.code === 200) {
                    Cookies.set('accessToken', res.token, {
                        expires: 7,
                        path: '/',
                    });
                    dispatch(LOGIN(res.user));
                    toast.success(res.message || 'Đăng nhập Google thành công!');
                    navigate(config.routes.dashboard);
                } else {
                    toast.error(res?.message || 'Đăng nhập Google thất bại!');
                }
            } catch (error) {
                toast.error(error?.message || 'Lỗi kết nối máy chủ!');
            } finally {
                setLoading(false);
            }
        },
        onError: () => {
            toast.error('Đăng nhập Google không thành công hoặc đã bị huỷ!');
        },
    });

    return (
        <div className="min-h-screen w-full overflow-x-hidden overflow-y-auto relative transition-colors duration-300 bg-[#f7f9fa] dark:bg-[#18191a]">
            {/* ================= FLOATING TOP BAR (TRONG SUỐT, KHÔNG DẢI HEADER) ================= */}
            <div className="absolute top-0 left-0 w-full flex items-center justify-between px-6 sm:px-12 py-5 z-50">
                {/* Logo & Tên thương hiệu */}
                <div className="flex items-center gap-3 select-none">
                    <img src={logo} alt="Nexus" className="w-9 h-9 sm:w-11 sm:h-11 object-contain drop-shadow-md hover:scale-110 transition-transform duration-300" />
                    <span className="text-xl sm:text-2xl font-extrabold tracking-tight bg-gradient-to-r from-blue-500 via-indigo-500 to-purple-600 bg-clip-text text-transparent">
                        Nexus
                    </span>
                </div>

                {/* Nút chuyển đổi Sáng / Tối dạng Pill Floating */}
                <div
                    className="flex items-center p-1 w-[55px] h-[30px] rounded-full border-2 cursor-pointer border-black/70 dark:bg-[#3A3B3C] bg-white/80 backdrop-blur-md dark:border-[#929292] relative shadow-md transition-all duration-300 hover:scale-105 select-none"
                    onClick={handleToggleTheme}
                    role="button"
                    title={dark === 'dark' ? 'Chuyển sang giao diện Sáng' : 'Chuyển sang giao diện Tối'}
                >
                    <Sun size={20} className="absolute left-1.5 text-black/80 font-extrabold transition-all duration-300 dark:translate-x-[15px] dark:opacity-0" />
                    <Moon size={20} className="absolute right-1 font-extrabold text-white transition-all duration-300 dark:translate-x-0 translate-x-[-15px] opacity-0 dark:opacity-100" />
                </div>
            </div>

            {/* ================= MAIN CONTENT TRÀN VIỀN ================= */}
            <div className="relative w-full min-h-screen flex items-center justify-center lg:justify-between">
                {/* Background hình vũ trụ chế độ tối */}
                {dark === 'dark' && (
                    <div
                        style={{ backgroundImage: `url('${darkBackground}')` }}
                        className="fixed w-full h-full bottom-0 left-0 opacity-70 wave object-contain pointer-events-none"
                    />
                )}

                {/* Phần bên trái: Form Đăng nhập / Đăng ký trực tiếp */}
                <div className="w-full lg:w-[48%] xl:w-[42%] flex flex-col items-center justify-center px-4 sm:px-8 lg:pl-12 xl:pl-16 z-20 pt-24 pb-12">
                    <div className="w-full max-w-[430px] bg-white/95 dark:bg-[#242526]/95 backdrop-blur-md rounded-3xl shadow-2xl border border-gray-100 dark:border-white/10 p-6 sm:p-8 transition-all duration-300">
                        {/* Tiêu đề & chuyển đổi Tab — ẩn khi đang ở flow quên mật khẩu */}
                        {!['forget', 'otp', 'reset', 'done'].includes(authMode) && (
                        <div className="flex items-center justify-between border-b border-gray-200 dark:border-white/10 pb-4 mb-5">
                            <div className="flex gap-x-2 bg-gray-100 dark:bg-[#18191a] p-1.5 rounded-2xl w-full">
                                <button
                                    type="button"
                                    onClick={() => setAuthMode('login')}
                                    className={`flex-1 py-2 text-sm sm:text-base font-semibold rounded-xl transition-all duration-200 ${
                                        authMode === 'login'
                                            ? 'bg-white dark:bg-[#3a3b3c] text-gray-900 dark:text-white shadow-sm'
                                            : 'text-gray-500 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-200'
                                    }`}
                                >
                                    Đăng nhập
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setAuthMode('register')}
                                    className={`flex-1 py-2 text-sm sm:text-base font-semibold rounded-xl transition-all duration-200 ${
                                        authMode === 'register'
                                            ? 'bg-white dark:bg-[#3a3b3c] text-gray-900 dark:text-white shadow-sm'
                                            : 'text-gray-500 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-200'
                                    }`}
                                >
                                    Đăng ký
                                </button>
                            </div>
                        </div>
                        )}

                        {/* ================= FORM ĐĂNG NHẬP ================= */}
                        {authMode === 'login' && (
                            <form onSubmit={handleLoginSubmit(onLogin)} className="space-y-4">
                                <div className="text-left">
                                    <h2 className="text-2xl font-bold text-gray-900 dark:text-white">
                                        Chào mừng trở lại!
                                    </h2>
                                    <p className="text-xs sm:text-sm text-gray-500 dark:text-gray-400 mt-1">
                                        Nơi câu chuyện của bạn bắt đầu lan toả.
                                    </p>
                                </div>

                                {/* Email */}
                                <div>
                                    <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                                        Email
                                    </label>
                                    <div className="relative flex items-center">
                                        <input
                                            {...registerLogin('email')}
                                            type="email"
                                            placeholder="namtran@gmail.com"
                                            disabled={loading}
                                            className="w-full h-11 px-4 pr-10 rounded-xl bg-gray-50 dark:bg-[#18191a] border border-gray-200 dark:border-white/10 text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-orange-500/50 transition-all"
                                        />
                                        <Mail size={18} className="absolute right-3 text-gray-400" />
                                    </div>
                                    {loginErrors.email && (
                                        <p className="text-xs text-red-500 mt-1">{loginErrors.email.message}</p>
                                    )}
                                </div>

                                {/* Mật khẩu */}
                                <div>
                                    <div className="flex justify-between items-center mb-1">
                                        <label className="text-xs font-semibold text-gray-700 dark:text-gray-300">
                                            Mật khẩu
                                        </label>
                                        <button
                                            type="button"
                                            onClick={() => { setForgetEmail(''); setAuthMode('forget'); }}
                                            className="text-xs text-orange-500 hover:underline"
                                        >
                                            Quên mật khẩu?
                                        </button>
                                    </div>
                                    <div className="relative flex items-center">
                                        <input
                                            {...registerLogin('password')}
                                            type={showLoginPassword ? 'text' : 'password'}
                                            placeholder="••••••••"
                                            disabled={loading}
                                            className="w-full h-11 px-4 pr-10 rounded-xl bg-gray-50 dark:bg-[#18191a] border border-gray-200 dark:border-white/10 text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-orange-500/50 transition-all"
                                        />
                                        <button
                                            type="button"
                                            onClick={() => setShowLoginPassword(!showLoginPassword)}
                                            className="absolute right-3 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
                                        >
                                            {showLoginPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                                        </button>
                                    </div>
                                    {loginErrors.password && (
                                        <p className="text-xs text-red-500 mt-1">{loginErrors.password.message}</p>
                                    )}
                                </div>

                                {/* Nút Đăng nhập */}
                                <button
                                    type="submit"
                                    disabled={loading}
                                    className="w-full h-11 mt-2 bg-gray-100 hover:bg-gray-200 text-gray-900 dark:bg-blue-600 dark:hover:bg-blue-700 dark:text-white font-semibold rounded-xl border border-gray-300 dark:border-transparent shadow-sm flex items-center justify-center gap-2 transition-all active:scale-[0.98] disabled:opacity-70"
                                >
                                    {loading ? (
                                        <Loader2 className="animate-spin" size={20} />
                                    ) : (
                                        'Đăng nhập'
                                    )}
                                </button>

                                {/* Đăng nhập bằng Google */}
                                <div className="pt-2">
                                    <div className="relative flex items-center justify-center text-xs text-gray-400 mb-3">
                                        <div className="border-t border-gray-200 dark:border-white/10 w-full" />
                                        <span className="bg-white dark:bg-[#242526] px-3 z-10 shrink-0">
                                            Hoặc tiếp tục với
                                        </span>
                                        <div className="border-t border-gray-200 dark:border-white/10 w-full" />
                                    </div>

                                    <button
                                        type="button"
                                        onClick={() => handleGoogleLogin()}
                                        disabled={loading}
                                        className="w-full h-11 flex items-center justify-center gap-3 border border-gray-200 dark:border-white/10 rounded-xl hover:bg-gray-50 dark:hover:bg-[#3a3b3c] transition-all bg-white dark:bg-[#18191a] text-sm font-semibold text-gray-700 dark:text-gray-200 shadow-sm active:scale-[0.98] disabled:opacity-70"
                                    >
                                        <img src={iconGG} alt="Google" className="w-5 h-5 rounded-full" />
                                        <span>Google</span>
                                    </button>
                                </div>

                                {/* Chuyển sang Đăng ký */}
                                <p className="text-xs sm:text-sm text-center text-gray-600 dark:text-gray-400 pt-2">
                                    Chưa có tài khoản?{' '}
                                    <button
                                        type="button"
                                        onClick={() => setAuthMode('register')}
                                        className="text-gray-900 dark:text-white font-semibold hover:underline"
                                    >
                                        Đăng ký miễn phí
                                    </button>
                                </p>
                            </form>
                        )}

                        {/* ================= FORM ĐĂNG KÝ ================= */}
                        {authMode === 'register' && (
                            <form onSubmit={handleRegisterSubmit(onRegister)} className="space-y-3 sm:space-y-3.5">
                                <div className="text-left">
                                    <h2 className="text-2xl font-bold text-gray-900 dark:text-white">
                                        Tạo tài khoản mới
                                    </h2>
                                    <p className="text-xs sm:text-sm text-gray-500 dark:text-gray-400 mt-1">
                                        Tham gia cộng đồng Nexus ngay hôm nay.
                                    </p>
                                </div>

                                {/* Họ tên */}
                                <div>
                                    <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                                        Họ và tên
                                    </label>
                                    <div className="relative flex items-center">
                                        <input
                                            {...registerReg('fullName')}
                                            type="text"
                                            placeholder="Nguyễn Văn A"
                                            disabled={loading}
                                            className="w-full h-10 px-4 pr-10 rounded-xl bg-gray-50 dark:bg-[#18191a] border border-gray-200 dark:border-white/10 text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/50 transition-all"
                                        />
                                        <UserIcon size={18} className="absolute right-3 text-gray-400" />
                                    </div>
                                    {regErrors.fullName && (
                                        <p className="text-xs text-red-500 mt-0.5">{regErrors.fullName.message}</p>
                                    )}
                                </div>

                                {/* Email */}
                                <div>
                                    <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                                        Email
                                    </label>
                                    <div className="relative flex items-center">
                                        <input
                                            {...registerReg('email')}
                                            type="email"
                                            placeholder="namtran@gmail.com"
                                            disabled={loading}
                                            className="w-full h-10 px-4 pr-10 rounded-xl bg-gray-50 dark:bg-[#18191a] border border-gray-200 dark:border-white/10 text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/50 transition-all"
                                        />
                                        <Mail size={18} className="absolute right-3 text-gray-400" />
                                    </div>
                                    {regErrors.email && (
                                        <p className="text-xs text-red-500 mt-0.5">{regErrors.email.message}</p>
                                    )}
                                </div>

                                {/* Mật khẩu */}
                                <div>
                                    <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                                        Mật khẩu
                                    </label>
                                    <div className="relative flex items-center">
                                        <input
                                            {...registerReg('password')}
                                            type={showRegPassword ? 'text' : 'password'}
                                            placeholder="Ít nhất 8 ký tự"
                                            disabled={loading}
                                            className="w-full h-10 px-4 pr-10 rounded-xl bg-gray-50 dark:bg-[#18191a] border border-gray-200 dark:border-white/10 text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/50 transition-all"
                                        />
                                        <button
                                            type="button"
                                            onClick={() => setShowRegPassword(!showRegPassword)}
                                            className="absolute right-3 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
                                        >
                                            {showRegPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                                        </button>
                                    </div>
                                    {regErrors.password && (
                                        <p className="text-xs text-red-500 mt-0.5">{regErrors.password.message}</p>
                                    )}
                                </div>

                                {/* Nhập lại mật khẩu */}
                                <div>
                                    <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                                        Xác nhận mật khẩu
                                    </label>
                                    <div className="relative flex items-center">
                                        <input
                                            {...registerReg('rePassword')}
                                            type={showRegRePassword ? 'text' : 'password'}
                                            placeholder="Nhập lại mật khẩu"
                                            disabled={loading}
                                            className="w-full h-10 px-4 pr-10 rounded-xl bg-gray-50 dark:bg-[#18191a] border border-gray-200 dark:border-white/10 text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/50 transition-all"
                                        />
                                        <button
                                            type="button"
                                            onClick={() => setShowRegRePassword(!showRegRePassword)}
                                            className="absolute right-3 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
                                        >
                                            {showRegRePassword ? <EyeOff size={18} /> : <Eye size={18} />}
                                        </button>
                                    </div>
                                    {regErrors.rePassword && (
                                        <p className="text-xs text-red-500 mt-0.5">{regErrors.rePassword.message}</p>
                                    )}
                                </div>

                                {/* Nút Đăng ký */}
                                <button
                                    type="submit"
                                    disabled={loading}
                                    className="w-full h-11 mt-1 bg-gray-100 hover:bg-gray-200 text-gray-900 dark:bg-blue-600 dark:hover:bg-blue-700 dark:text-white font-semibold rounded-xl border border-gray-300 dark:border-transparent shadow-sm flex items-center justify-center gap-2 transition-all active:scale-[0.98] disabled:opacity-70"
                                >
                                    {loading ? (
                                        <Loader2 className="animate-spin" size={20} />
                                    ) : (
                                        'Đăng ký tài khoản'
                                    )}
                                </button>

                                {/* Đăng ký bằng Google */}
                                <div className="pt-1">
                                    <div className="relative flex items-center justify-center text-xs text-gray-400 mb-2.5">
                                        <div className="border-t border-gray-200 dark:border-white/10 w-full" />
                                        <span className="bg-white dark:bg-[#242526] px-3 z-10 shrink-0">
                                            Hoặc tiếp tục với
                                        </span>
                                        <div className="border-t border-gray-200 dark:border-white/10 w-full" />
                                    </div>

                                    <button
                                        type="button"
                                        onClick={() => handleGoogleLogin()}
                                        disabled={loading}
                                        className="w-full h-11 flex items-center justify-center gap-3 border border-gray-200 dark:border-white/10 rounded-xl hover:bg-gray-50 dark:hover:bg-[#3a3b3c] transition-all bg-white dark:bg-[#18191a] text-sm font-semibold text-gray-700 dark:text-gray-200 shadow-sm active:scale-[0.98] disabled:opacity-70"
                                    >
                                        <img src={iconGG} alt="Google" className="w-5 h-5 rounded-full" />
                                        <span>Google</span>
                                    </button>
                                </div>

                                {/* Chuyển sang Đăng nhập */}
                                <p className="text-xs sm:text-sm text-center text-gray-600 dark:text-gray-400 pt-1">
                                    Đã có tài khoản?{' '}
                                    <button
                                        type="button"
                                        onClick={() => setAuthMode('login')}
                                        className="text-gray-900 dark:text-white font-semibold hover:underline"
                                    >
                                        Đăng nhập ngay
                                    </button>
                                </p>
                            </form>
                        )}

                        {/* ================= QUÊN MẬT KHẨU - BƯỚC 1: NHẬP EMAIL ================= */}
                        {authMode === 'forget' && (
                            <form onSubmit={onSendOtp} className="space-y-5">
                                <div className="text-center">
                                    <div className="flex justify-center mb-3">
                                        <div className="w-12 h-12 rounded-full bg-orange-100 dark:bg-orange-500/15 flex items-center justify-center">
                                            <Mail className="text-orange-500" size={24} />
                                        </div>
                                    </div>
                                    <h2 className="text-xl font-bold text-gray-900 dark:text-white">Quên mật khẩu</h2>
                                    <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">Nhập email để nhận mã OTP đặt lại mật khẩu</p>
                                </div>
                                <div>
                                    <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">Email</label>
                                    <div className="relative flex items-center">
                                        <input
                                            type="email"
                                            value={forgetEmail}
                                            onChange={(e) => setForgetEmail(e.target.value)}
                                            placeholder="namtran@gmail.com"
                                            disabled={loading}
                                            className="w-full h-11 px-4 pr-10 rounded-xl bg-gray-50 dark:bg-[#18191a] border border-gray-200 dark:border-white/10 text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-orange-500/50 transition-all"
                                        />
                                        <Mail size={18} className="absolute right-3 text-gray-400" />
                                    </div>
                                </div>
                                <button type="submit" disabled={loading}
                                    className="w-full h-11 bg-gray-100 hover:bg-gray-200 text-gray-900 dark:bg-blue-600 dark:hover:bg-blue-700 dark:text-white font-semibold rounded-xl border border-gray-300 dark:border-transparent shadow-sm flex items-center justify-center gap-2 transition-all active:scale-[0.98] disabled:opacity-70">
                                    {loading ? <Loader2 size={18} className="animate-spin" /> : 'Gửi mã OTP'}
                                </button>
                                <button type="button" onClick={() => { setAuthMode('login'); setForgetEmail(''); }}
                                    className="w-full flex items-center justify-center gap-1.5 text-sm text-gray-500 dark:text-gray-400 hover:text-gray-800 dark:hover:text-white transition">
                                    <ArrowLeft size={15} /> Quay lại đăng nhập
                                </button>
                            </form>
                        )}

                        {/* ================= QUÊN MẬT KHẨU - BƯỚC 2: NHẬP OTP ================= */}
                        {authMode === 'otp' && (
                            <form onSubmit={onVerifyOtp} className="space-y-5">
                                <div className="text-center">
                                    <div className="flex justify-center mb-3">
                                        <div className="w-12 h-12 rounded-full bg-orange-100 dark:bg-orange-500/15 flex items-center justify-center">
                                            <KeyRound className="text-orange-500" size={24} />
                                        </div>
                                    </div>
                                    <h2 className="text-xl font-bold text-gray-900 dark:text-white">Nhập mã OTP</h2>
                                    <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                                        Mã 6 chữ số đã gửi đến <span className="font-semibold text-gray-700 dark:text-gray-200">{forgetEmail}</span>
                                    </p>
                                    <p className="text-xs text-gray-400 dark:text-gray-500 mt-0.5">Mã có hiệu lực trong 3 phút</p>
                                </div>
                                {/* 6 ô hiển thị giả + 1 input thật ẩn phía sau */}
                                <div className="relative flex justify-center gap-2">
                                    {Array.from({ length: 6 }).map((_, idx) => (
                                        <div
                                            key={idx}
                                            className={`w-10 h-11 flex items-center justify-center text-lg font-bold rounded-xl border-2 transition select-none
                                                ${otp.length === idx ? 'border-blue-500 ring-2 ring-blue-500/25' : 'border-gray-200 dark:border-white/15'}
                                                bg-gray-50 dark:bg-[#18191a] text-gray-900 dark:text-white`}
                                        >
                                            {otp[idx] || ''}
                                        </div>
                                    ))}
                                    <input
                                        ref={(el) => (otpRefs.current[0] = el)}
                                        type="text"
                                        inputMode="numeric"
                                        autoComplete="one-time-code"
                                        value={otp}
                                        onChange={handleOtpChange}
                                        disabled={loading}
                                        maxLength={6}
                                        className="absolute inset-0 w-full h-full opacity-0 cursor-text"
                                        autoFocus
                                    />
                                </div>
                                <button type="submit" disabled={loading || otp.length < 6}
                                    className="w-full h-11 bg-gray-100 hover:bg-gray-200 text-gray-900 dark:bg-blue-600 dark:hover:bg-blue-700 dark:text-white font-semibold rounded-xl border border-gray-300 dark:border-transparent shadow-sm flex items-center justify-center gap-2 transition-all active:scale-[0.98] disabled:opacity-70">
                                    {loading ? <Loader2 size={18} className="animate-spin" /> : 'Xác nhận OTP'}
                                </button>
                                <button type="button" onClick={() => setAuthMode('forget')}
                                    className="w-full flex items-center justify-center gap-1.5 text-sm text-gray-500 dark:text-gray-400 hover:text-gray-800 dark:hover:text-white transition">
                                    <ArrowLeft size={15} /> Nhập lại email
                                </button>
                            </form>
                        )}

                        {/* ================= QUÊN MẬT KHẨU - BƯỚC 3: MẬT KHẨU MỚI ================= */}
                        {authMode === 'reset' && (
                            <ResetPasswordForm loading={loading} onSubmit={onResetPassword} />
                        )}

                        {/* ================= QUÊN MẬT KHẨU - BƯỚC 4: THÀNH CÔNG ================= */}
                        {authMode === 'done' && (
                            <div className="text-center space-y-5 py-4">
                                <div className="flex justify-center">
                                    <div className="w-16 h-16 rounded-full bg-green-100 dark:bg-green-500/15 flex items-center justify-center">
                                        <CheckCircle2 className="text-green-500" size={36} />
                                    </div>
                                </div>
                                <div>
                                    <h2 className="text-xl font-bold text-gray-900 dark:text-white">Thành công!</h2>
                                    <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">Mật khẩu đã được đổi. Đăng nhập lại ngay.</p>
                                </div>
                                <button type="button" onClick={() => { setAuthMode('login'); setForgetEmail(''); setForgetToken(''); }}
                                    className="w-full h-11 bg-gray-100 hover:bg-gray-200 text-gray-900 dark:bg-blue-600 dark:hover:bg-blue-700 dark:text-white font-semibold rounded-xl border border-gray-300 dark:border-transparent shadow-sm transition-all active:scale-[0.98]">
                                    Về trang Đăng nhập
                                </button>
                            </div>
                        )}
                    </div>
                </div>

                {/* Phần bên phải: Trái đất và phi thuyền không gian (giữ nguyên đồ họa đẹp mắt) */}
                <div className="hidden lg:block relative w-[52%] xl:w-[58%] h-screen pointer-events-none">
                    <img
                        src={earth}
                        alt="earth"
                        className="absolute left-0 top-0 h-full w-full object-cover transition-50 z-10 opacity-100 dark:opacity-0"
                    />
                    <img
                        src={bgHome1}
                        alt="rocket light"
                        className="absolute left-0 top-[55px] object-contain transition-50 z-10 dark:translate-x-[100%] dark:opacity-0 max-h-[85vh]"
                    />
                    <img
                        src={bgHome2}
                        alt="rocket dark"
                        className="absolute top-[45px] object-contain transition-50 z-10 opacity-0 translate-x-[100%] dark:translate-x-0 dark:opacity-100 max-h-[85vh]"
                    />
                </div>
            </div>
        </div>
    );
};

export default Home;
