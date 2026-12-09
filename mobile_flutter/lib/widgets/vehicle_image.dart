// ignore_for_file: deprecated_member_use
import 'package:flutter/material.dart';

import '../app_theme.dart';

String? vehicleAsset(String name) {
  final n = name.toLowerCase().replaceAll(RegExp(r'[^a-z0-9]'), '');
  const assets = {
    'rav4': 'toyota-rav4.jpg',
    'corolla': 'toyota-corolla.jpg',
    'mazda3': 'mazda-3.jpg',
    'accent': 'hyundai-accent.jpg',
    'rio': 'kia-rio.jpg',
    'seltos': 'kia-seltos.jpg',
    'sportage': 'kia-sportage.jpg',
    'kicks': 'nissan-kicks.jpg',
    'sentra': 'nissan-sentra.jpg',
    'duster': 'renault-duster.jpg',
    'swift': 'suzuki-swift.jpg',
    'tcross': 'volkswagen-tcross.jpg',
  };
  for (final entry in assets.entries) {
    if (n.contains(entry.key)) return 'assets/vehicles/${entry.value}';
  }
  return null;
}

class VehicleImage extends StatelessWidget {
  const VehicleImage({
    super.key,
    required this.name,
    this.height = 190,
    this.fit = BoxFit.cover,
  });
  final String name;
  final double height;
  final BoxFit fit;
  @override
  Widget build(BuildContext context) {
    final asset = vehicleAsset(name);
    return Container(
      height: height,
      color: MduColors.surfaceSecondary,
      child: asset == null
          ? const Center(
              child: Icon(
                Icons.directions_car_outlined,
                size: 48,
                color: MduColors.muted,
              ),
            )
          : Image.asset(
              asset,
              width: double.infinity,
              fit: fit,
              semanticLabel: name,
            ),
    );
  }
}
