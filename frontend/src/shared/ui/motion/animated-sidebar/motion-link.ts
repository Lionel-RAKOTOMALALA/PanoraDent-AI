import { motion } from "motion/react";
import Link from "next/link";

/**
 * Lien animé du routeur Next (adaptation PanoraDent) : les entrées de la barre
 * latérale naviguent côté client, sans recharger la page comme un `<a>` simple.
 */
export const MotionLink = motion.create(Link);
