// ignore_for_file: deprecated_member_use
import 'package:flutter/material.dart';
import '../app_theme.dart';

class BrandLogo extends StatelessWidget {
  const BrandLogo({super.key, this.compact = false});
  final bool compact;
  @override Widget build(BuildContext context) => Row(mainAxisSize: MainAxisSize.min, children: [Container(width: compact ? 38 : 44, height: compact ? 36 : 42, alignment: Alignment.center, decoration: BoxDecoration(color: MduColors.primary, borderRadius: BorderRadius.circular(10)), child: const Text('m.', style: TextStyle(color: Colors.white, fontSize: 25, fontWeight: FontWeight.w800, letterSpacing: -3))), const SizedBox(width: 10), if(!compact) const Text('maneja\nde una.', style: TextStyle(color: MduColors.text, fontWeight: FontWeight.w800, fontSize: 18, height: .92, letterSpacing: -1))]);
}
