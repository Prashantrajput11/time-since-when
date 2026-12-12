import { useRouter } from 'expo-router';

import { CategoryForm } from '@/features/categories/category-form';
import { FormPlaceholder } from '@/features/common/form-parts';
import { useCategories } from '@/services/database';

export default function NewCategoryScreen() {
  const router = useRouter();
  const categories = useCategories();
  if (categories.status === 'loading') return <FormPlaceholder onClose={() => router.back()} />;
  return <CategoryForm categories={categories.status === 'ready' ? categories.data : []} />;
}
