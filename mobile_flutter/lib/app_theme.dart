// ignore_for_file: deprecated_member_use
import 'package:flutter/material.dart';

abstract final class MduColors {
  static const primary = Color(0xff244DEB), primaryDark = Color(0xff173BCC), accent = Color(0xffD8F568);
  static const background = Color(0xffFAFBF9), surface = Color(0xffFFFFFF), surfaceSecondary = Color(0xffF0F3F1);
  static const text = Color(0xff172C35), muted = Color(0xff66737B), border = Color(0xffDFE5E3);
  static const success = Color(0xff246C50), warning = Color(0xff946015), danger = Color(0xffAD4146);
}

ThemeData mduTheme() => ThemeData(
  useMaterial3: true,
  scaffoldBackgroundColor: MduColors.background,
  colorScheme: const ColorScheme.light(primary: MduColors.primary, secondary: MduColors.accent, surface: MduColors.surface, onSurface: MduColors.text, error: MduColors.danger),
  fontFamily: 'Inter',
  appBarTheme: const AppBarTheme(backgroundColor: MduColors.background, foregroundColor: MduColors.text, elevation: 0, scrolledUnderElevation: 0),
  cardTheme: const CardThemeData(color: MduColors.surface, elevation: 0, margin: EdgeInsets.zero, shape: RoundedRectangleBorder(borderRadius: BorderRadius.all(Radius.circular(16)), side: BorderSide(color: MduColors.border))),
  inputDecorationTheme: InputDecorationTheme(filled: true, fillColor: MduColors.surface, labelStyle: const TextStyle(color: MduColors.muted, fontWeight: FontWeight.w600), border: OutlineInputBorder(borderRadius: BorderRadius.circular(10), borderSide: const BorderSide(color: MduColors.border)), enabledBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(10), borderSide: const BorderSide(color: MduColors.border))),
  filledButtonTheme: FilledButtonThemeData(style: FilledButton.styleFrom(backgroundColor: MduColors.primary, foregroundColor: Colors.white, minimumSize: const Size.fromHeight(52), shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)), textStyle: const TextStyle(fontWeight: FontWeight.w700))),
);
