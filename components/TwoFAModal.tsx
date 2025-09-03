import { useVerify2FA } from '@/hooks/useEnable2FA';
import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import React, { useEffect, useRef, useState } from 'react';
import {
    Alert,
    Image,
    Modal,
    Pressable,
    StyleSheet,
    TextInput,
    View
} from 'react-native';
import { AppText } from './AppText';

interface Props {
    visible: boolean;
    onClose: () => void;
    method: 'email' | 'authenticator';
    qrCode?: string | null;
    secret?: string | null;
}

const TwoFAModal: React.FC<Props> = ({
    visible,
    onClose,
    method,
    qrCode,
    secret,
}) => {
    const [otp, setOtp] = useState<string[]>(['', '', '', '', '', '']);
    const [copied, setCopied] = useState(false);
    const inputs = useRef<TextInput[]>([]);

    const verifyOTP = useVerify2FA();

    const submitCode = () =>
        verifyOTP.mutate(otp.join(''), {
            onSuccess: () => {
                Alert.alert('Success', 'Two-factor authentication enabled!');
                onClose();
            },
            onError: () => {
                Alert.alert('Invalid code', 'Please try again.');
            },
        });

    const handleChange = (text: string, index: number) => {
        if (!/^\d?$/.test(text)) return;
        const next = [...otp];
        next[index] = text;
        setOtp(next);
        if (text && index < 5) inputs.current[index + 1]?.focus();
    };

    const handleCopy = async () => {
        if (!secret) return;
        await Clipboard.setStringAsync(secret);
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
    };

    useEffect(() => {
        if (visible) setOtp(['', '', '', '', '', '']);
    }, [visible]);

    const allFilled = otp.every((d) => d.length === 1);

    return (
        <Modal visible={visible} animationType="slide" transparent>
            <View style={styles.backdrop}>
                <View style={styles.box}>
                    <AppText style={styles.title}>
                        {method === 'email'
                            ? 'Enter the code sent to your email'
                            : 'Scan the QR code and enter the code from your authenticator app'}
                    </AppText>

                    {method === 'authenticator' && qrCode && (
                        <>
                            <Image source={{ uri: qrCode }} style={styles.qr} />

                            {secret && (
                                <>
                                    <AppText style={styles.title}>Secret</AppText>
                                    <Pressable style={styles.secretPressable} onPress={handleCopy}>
                                        <View style={styles.secretContainer}>
                                            <AppText
                                                style={styles.secretCode}
                                                selectable
                                                numberOfLines={3}
                                                ellipsizeMode="middle"
                                            >
                                                {secret}
                                            </AppText>
                                            <Ionicons
                                                name="copy-outline"
                                                size={16}
                                                color="#555"
                                                style={styles.copyIcon}
                                            />
                                        </View>
                                        {copied && (
                                            <AppText style={styles.copied}>Copied!</AppText>
                                        )}
                                    </Pressable>
                                </>
                            )}
                        </>
                    )}

                    <View style={styles.otpRow}>
                        {otp.map((digit, idx) => (
                            <TextInput
                                key={idx}
                                ref={(r) => (inputs.current[idx] = r!)}
                                style={styles.input}
                                keyboardType="number-pad"
                                maxLength={1}
                                value={digit}
                                onChangeText={(t) => handleChange(t, idx)}
                            />
                        ))}
                    </View>

                    <Pressable
                        style={[
                            styles.btn,
                            (!allFilled || verifyOTP.isPending) && { opacity: 0.5 },
                        ]}
                        disabled={!allFilled || verifyOTP.isPending}
                        onPress={submitCode}
                    >
                        <AppText style={styles.btnTxt}>
                            {verifyOTP.isPending ? 'Verifying…' : 'Verify'}
                        </AppText>
                    </Pressable>

                    <Pressable style={styles.cancel} onPress={onClose}>
                        <AppText style={{ color: '#444' }}>Cancel</AppText>
                    </Pressable>
                </View>
            </View>
        </Modal>
    );
};

const styles = StyleSheet.create({
    backdrop: {
        flex: 1,
        backgroundColor: '#0009',
        justifyContent: 'center',
        alignItems: 'center',
    },
    box: {
        width: '95%',
        backgroundColor: '#FFF',
        borderRadius: 12,
        padding: 24,
        alignItems: 'center',
    },
    title: {
        fontSize: 16,
        fontWeight: '600',
        textAlign: 'center',
        marginBottom: 12,
    },
    qr: {
        width: 160,
        height: 160,
        marginBottom: 12,
    },
    secretPressable: {
        width: '100%',
        alignItems: 'center',
        marginBottom: 8,
    },
    secretContainer: {
        height: 32,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        flexWrap: 'nowrap',
        maxWidth: '100%',
        paddingHorizontal: 8,
    },
    secretCode: {
        fontFamily: 'monospace',
        fontWeight: 'bold',
        fontSize: 12,
        color: '#000',
        textAlign: 'center',
        flexShrink: 1,
        maxWidth: '90%',
    },
    copyIcon: {
        marginLeft: 6,
        marginTop: 1,
    },
    copied: {
        fontSize: 12,
        color: '#2E7D32',
        textAlign: 'center',
        marginTop: 4,
    },
    otpRow: {
        flexDirection: 'row',
        gap: 8,
        marginVertical: 14,
    },
    input: {
        width: 42,
        height: 48,
        borderBottomWidth: 1,
        borderColor: '#888',
        textAlign: 'center',
        fontSize: 20,
    },
    btn: {
        backgroundColor: '#2E7D32',
        borderRadius: 8,
        paddingVertical: 10,
        paddingHorizontal: 28,
    },
    btnTxt: {
        color: '#FFF',
        fontWeight: '700',
    },
    cancel: {
        marginTop: 12,
    },
});

export default TwoFAModal;
