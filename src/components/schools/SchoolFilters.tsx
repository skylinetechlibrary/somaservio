import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Search } from 'lucide-react';
import { SCHOOL_CATEGORIES, CURRICULUM_TYPES, UGANDA_DISTRICTS, type SchoolFilters } from './types';

interface SchoolFiltersProps {
  filters: SchoolFilters;
  onFiltersChange: (filters: SchoolFilters) => void;
}

const SchoolFiltersComponent = ({ filters, onFiltersChange }: SchoolFiltersProps) => {
  const handleChange = (key: keyof SchoolFilters, value: string) => {
    onFiltersChange({ ...filters, [key]: value });
  };

  return (
    <div className="sticky top-0 z-10 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 border-b border-border py-4">
      <div className="container mx-auto px-4">
        <div className="flex flex-col sm:flex-row gap-3">
          {/* Search */}
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search schools by name..."
              value={filters.search}
              onChange={(e) => handleChange('search', e.target.value)}
              className="pl-9"
            />
          </div>

          {/* Category Filter */}
          <Select value={filters.category} onValueChange={(v) => handleChange('category', v)}>
            <SelectTrigger className="w-full sm:w-[150px]">
              <SelectValue placeholder="Category" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Categories</SelectItem>
              {SCHOOL_CATEGORIES.map((cat) => (
                <SelectItem key={cat.value} value={cat.value}>
                  {cat.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {/* District Filter */}
          <Select value={filters.district} onValueChange={(v) => handleChange('district', v)}>
            <SelectTrigger className="w-full sm:w-[150px]">
              <SelectValue placeholder="District" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Districts</SelectItem>
              {UGANDA_DISTRICTS.map((district) => (
                <SelectItem key={district} value={district}>
                  {district}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {/* Curriculum Filter */}
          <Select value={filters.curriculum} onValueChange={(v) => handleChange('curriculum', v)}>
            <SelectTrigger className="w-full sm:w-[150px]">
              <SelectValue placeholder="Curriculum" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Curricula</SelectItem>
              {CURRICULUM_TYPES.map((curr) => (
                <SelectItem key={curr.value} value={curr.value}>
                  {curr.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>
    </div>
  );
};

export default SchoolFiltersComponent;
