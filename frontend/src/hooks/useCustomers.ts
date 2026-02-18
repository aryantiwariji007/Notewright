import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { customersApi, companiesApi, CustomerCreateInput } from '@/lib/api';

export function useCustomers() {
    return useQuery({
        queryKey: ['customers'],
        queryFn: () => customersApi.list(),
    });
}

export function useCustomer(id: string) {
    return useQuery({
        queryKey: ['customers', id],
        queryFn: () => customersApi.get(id),
        enabled: !!id,
    });
}

export function useCustomerNotes(id: string) {
    return useQuery({
        queryKey: ['customers', id, 'notes'],
        queryFn: () => customersApi.getNotes(id),
        enabled: !!id,
    });
}

export function useCreateCustomer() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (data: CustomerCreateInput) => customersApi.create(data),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['customers'] });
        },
    });
}

export function useDeleteCustomer() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (id: string) => customersApi.delete(id),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['customers'] });
        },
    });
}

export function useCompanies() {
    return useQuery({
        queryKey: ['companies'],
        queryFn: () => companiesApi.list(),
    });
}

export function useCompany(id: string) {
    return useQuery({
        queryKey: ['companies', id],
        queryFn: () => companiesApi.get(id),
        enabled: !!id,
    });
}

export function useCompanyNotes(id: string) {
    return useQuery({
        queryKey: ['companies', id, 'notes'],
        queryFn: () => companiesApi.getNotes(id),
        enabled: !!id,
    });
}
