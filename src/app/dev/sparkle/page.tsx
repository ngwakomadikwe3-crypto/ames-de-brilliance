import { notFound } from 'next/navigation';
import SparkleCheck from './SparkleCheck';
// One diamond with the collection's sparkle (diamond-sparkle), small, for checking the shader. Development only.
export default function Sparkle() {
  if (process.env.NODE_ENV !== 'development') notFound();
  return <SparkleCheck />;
}
