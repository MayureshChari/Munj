import logo from '../assets/logo.svg';

/** "M" for Munj and Mayuresh, with a lamp flame above it. */
export default function LogoMark({ className = 'h-12 w-12' }) {
  return <img src={logo} alt="" aria-hidden="true" draggable="false" className={className} />;
}
