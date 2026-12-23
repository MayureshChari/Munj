import logo from '../assets/logo.svg';

/** Camera viewfinder + lamp flame + the sacred thread of the Munj, worn diagonally. */
export default function LogoMark({ className = 'h-12 w-12' }) {
  return <img src={logo} alt="" aria-hidden="true" draggable="false" className={className} />;
}
