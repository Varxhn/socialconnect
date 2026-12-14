import { lazy, Suspense, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import api from '../services/api';
import { useToast } from '../context/ToastContext';
import PostCard from '../components/PostCard';
import SkeletonPost from '../components/SkeletonPost';
import { routeImporters } from '../utils/prefetch';

const PostModal = lazy(routeImporters.postModal);

export default function PostDetailPage() {
  const { id } = useParams();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [post, setPost] = useState(null);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      try {
        const { data } = await api.get(`/posts/${id}`);
        if (active) setPost(data.post);
      } catch (err) {
        if (active) showToast(err.message, 'error');
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [id, showToast]);

  return (
    <div style={{ maxWidth: 660, margin: '0 auto' }}>
      <Link
        to="/"
        className="btn btn-secondary btn-sm"
        style={{ marginBottom: 16 }}
      >
        <ArrowLeft size={16} /> Back to Feed
      </Link>

      {loading ? (
        <SkeletonPost />
      ) : !post ? (
        <div className="card" style={{ padding: 36, textAlign: 'center' }}>
          <h3 style={{ marginTop: 0 }}>Post not found</h3>
          <p style={{ color: 'var(--text-secondary)' }}>
            This post may have been deleted.
          </p>
        </div>
      ) : (
        <PostCard
          post={post}
          defaultOpenComments
          onEdit={() => setEditing(true)}
          onDeleted={() => navigate('/')}
          onUpdated={(updated) => setPost(updated)}
        />
      )}

      <Suspense fallback={null}>
        {editing && (
          <PostModal
            isOpen={editing}
            postToEdit={post}
            onClose={() => setEditing(false)}
            onSaved={(updated) => setPost(updated)}
          />
        )}
      </Suspense>
    </div>
  );
}
