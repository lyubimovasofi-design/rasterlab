import { Link } from 'react-router-dom';

export default function NotFoundPage() {
  return (
    <div className="page narrow center">
      <h1 className="big-code">404</h1>
      <p className="muted">Такой страницы нет.</p>
      <Link to="/" className="btn btn-primary">В галерею</Link>
    </div>
  );
}
