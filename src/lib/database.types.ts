
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "graphql_public": {
          Tables: {
            [_ in never]: never
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "graphql":
{ Args: { "extensions"?: Json,"operationName"?: string,"query"?: string,"variables"?: Json }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"public": {
          Tables: {
            "accounts": {
                  Row: {
                    "code": string,"created_at": string,"deleted_at": string | null,"description": string | null,"id": string,"is_active": boolean,"is_header": boolean,"is_system": boolean,"name": string,"parent_code": string | null,"side": Database["public"]['Enums']["normal_side"],"tenant_id": string,"type": Database["public"]['Enums']["account_type"],"updated_at": string,"vat_rate": number | null,"void_reason": string | null
                  }
                  Insert: {
                    "code": string,"created_at"?: string,"deleted_at"?: string | null,"description"?: string | null,"id"?: string,"is_active"?: boolean,"is_header"?: boolean,"is_system"?: boolean,"name": string,"parent_code"?: string | null,"side": Database["public"]['Enums']["normal_side"],"tenant_id": string,"type": Database["public"]['Enums']["account_type"],"updated_at"?: string,"vat_rate"?: number | null,"void_reason"?: string | null
                  }
                  Update: {
                    "code"?: string,"created_at"?: string,"deleted_at"?: string | null,"description"?: string | null,"id"?: string,"is_active"?: boolean,"is_header"?: boolean,"is_system"?: boolean,"name"?: string,"parent_code"?: string | null,"side"?: Database["public"]['Enums']["normal_side"],"tenant_id"?: string,"type"?: Database["public"]['Enums']["account_type"],"updated_at"?: string,"vat_rate"?: number | null,"void_reason"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "accounts_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "platform_tenants"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "accounts_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "tenants"
      referencedColumns: ["id"]
    }
                  ]
                },"audit_log": {
                  Row: {
                    "action": string,"actor_id": string | null,"actor_name": string | null,"at": string,"changed": Json | null,"id": number,"new_values": Json | null,"old_values": Json | null,"reason": string | null,"record_id": string,"table_name": string,"tenant_id": string
                  }
                  Insert: {
                    "action": string,"actor_id"?: string | null,"actor_name"?: string | null,"at"?: string,"changed"?: Json | null,"id"?: number,"new_values"?: Json | null,"old_values"?: Json | null,"reason"?: string | null,"record_id": string,"table_name": string,"tenant_id": string
                  }
                  Update: {
                    "action"?: string,"actor_id"?: string | null,"actor_name"?: string | null,"at"?: string,"changed"?: Json | null,"id"?: number,"new_values"?: Json | null,"old_values"?: Json | null,"reason"?: string | null,"record_id"?: string,"table_name"?: string,"tenant_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "audit_log_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "platform_tenants"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "audit_log_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "tenants"
      referencedColumns: ["id"]
    }
                  ]
                },"bill_lines": {
                  Row: {
                    "account_id": string | null,"amount": number,"bill_id": string,"description": string,"id": string,"quantity": number,"sort_order": number,"tenant_id": string,"unit_price": number
                  }
                  Insert: {
                    "account_id"?: string | null,"amount"?: number,"bill_id": string,"description": string,"id"?: string,"quantity"?: number,"sort_order"?: number,"tenant_id": string,"unit_price"?: number
                  }
                  Update: {
                    "account_id"?: string | null,"amount"?: number,"bill_id"?: string,"description"?: string,"id"?: string,"quantity"?: number,"sort_order"?: number,"tenant_id"?: string,"unit_price"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "bill_lines_account_fk"
      columns: ["tenant_id","account_id"]
isOneToOne: false
      referencedRelation: "accounts"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "bill_lines_bill_fk"
      columns: ["tenant_id","bill_id"]
isOneToOne: false
      referencedRelation: "payables_aging"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "bill_lines_bill_fk"
      columns: ["tenant_id","bill_id"]
isOneToOne: false
      referencedRelation: "supplier_bills"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "bill_lines_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "platform_tenants"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "bill_lines_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "tenants"
      referencedColumns: ["id"]
    }
                  ]
                },"bill_payments": {
                  Row: {
                    "amount": number,"bill_id": string,"created_at": string,"deleted_at": string | null,"id": string,"method": string,"note": string | null,"paid_on": string,"reference": string | null,"tenant_id": string,"updated_at": string,"void_reason": string | null
                  }
                  Insert: {
                    "amount": number,"bill_id": string,"created_at"?: string,"deleted_at"?: string | null,"id"?: string,"method"?: string,"note"?: string | null,"paid_on"?: string,"reference"?: string | null,"tenant_id": string,"updated_at"?: string,"void_reason"?: string | null
                  }
                  Update: {
                    "amount"?: number,"bill_id"?: string,"created_at"?: string,"deleted_at"?: string | null,"id"?: string,"method"?: string,"note"?: string | null,"paid_on"?: string,"reference"?: string | null,"tenant_id"?: string,"updated_at"?: string,"void_reason"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "bill_payments_bill_fk"
      columns: ["tenant_id","bill_id"]
isOneToOne: false
      referencedRelation: "payables_aging"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "bill_payments_bill_fk"
      columns: ["tenant_id","bill_id"]
isOneToOne: false
      referencedRelation: "supplier_bills"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "bill_payments_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "platform_tenants"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "bill_payments_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "tenants"
      referencedColumns: ["id"]
    }
                  ]
                },"country_templates": {
                  Row: {
                    "code": string,"currency": string,"driver_docs": (string)[],"free_hours": number,"label": string,"tax_label": string,"tax_rate": number,"timezone": string,"vehicle_docs": (string)[]
                  }
                  Insert: {
                    "code": string,"currency": string,"driver_docs"?: (string)[],"free_hours"?: number,"label": string,"tax_label": string,"tax_rate": number,"timezone": string,"vehicle_docs"?: (string)[]
                  }
                  Update: {
                    "code"?: string,"currency"?: string,"driver_docs"?: (string)[],"free_hours"?: number,"label"?: string,"tax_label"?: string,"tax_rate"?: number,"timezone"?: string,"vehicle_docs"?: (string)[]
                  }
                  Relationships: [
                    
                  ]
                },"customer_sites": {
                  Row: {
                    "address": string | null,"city": string | null,"contact_name": string | null,"contact_phone": string | null,"country": string | null,"created_at": string,"customer_id": string,"deleted_at": string | null,"geofence_m": number,"id": string,"lat": number | null,"lng": number | null,"name": string,"tenant_id": string,"updated_at": string,"void_reason": string | null
                  }
                  Insert: {
                    "address"?: string | null,"city"?: string | null,"contact_name"?: string | null,"contact_phone"?: string | null,"country"?: string | null,"created_at"?: string,"customer_id": string,"deleted_at"?: string | null,"geofence_m"?: number,"id"?: string,"lat"?: number | null,"lng"?: number | null,"name": string,"tenant_id": string,"updated_at"?: string,"void_reason"?: string | null
                  }
                  Update: {
                    "address"?: string | null,"city"?: string | null,"contact_name"?: string | null,"contact_phone"?: string | null,"country"?: string | null,"created_at"?: string,"customer_id"?: string,"deleted_at"?: string | null,"geofence_m"?: number,"id"?: string,"lat"?: number | null,"lng"?: number | null,"name"?: string,"tenant_id"?: string,"updated_at"?: string,"void_reason"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "customer_sites_customer_fk"
      columns: ["tenant_id","customer_id"]
isOneToOne: false
      referencedRelation: "customer_pnl"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "customer_sites_customer_fk"
      columns: ["tenant_id","customer_id"]
isOneToOne: false
      referencedRelation: "customers"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "customer_sites_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "platform_tenants"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "customer_sites_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "tenants"
      referencedColumns: ["id"]
    }
                  ]
                },"customers": {
                  Row: {
                    "address": string | null,"code": string,"created_at": string,"credit_limit": number | null,"currency": string | null,"deleted_at": string | null,"detention_rate": number,"email": string | null,"free_hours": number | null,"id": string,"is_active": boolean,"legal_name": string | null,"name": string,"notes": string | null,"payment_terms_days": number,"phone": string | null,"tax_number": string | null,"tenant_id": string,"updated_at": string,"void_reason": string | null
                  }
                  Insert: {
                    "address"?: string | null,"code": string,"created_at"?: string,"credit_limit"?: number | null,"currency"?: string | null,"deleted_at"?: string | null,"detention_rate"?: number,"email"?: string | null,"free_hours"?: number | null,"id"?: string,"is_active"?: boolean,"legal_name"?: string | null,"name": string,"notes"?: string | null,"payment_terms_days"?: number,"phone"?: string | null,"tax_number"?: string | null,"tenant_id": string,"updated_at"?: string,"void_reason"?: string | null
                  }
                  Update: {
                    "address"?: string | null,"code"?: string,"created_at"?: string,"credit_limit"?: number | null,"currency"?: string | null,"deleted_at"?: string | null,"detention_rate"?: number,"email"?: string | null,"free_hours"?: number | null,"id"?: string,"is_active"?: boolean,"legal_name"?: string | null,"name"?: string,"notes"?: string | null,"payment_terms_days"?: number,"phone"?: string | null,"tax_number"?: string | null,"tenant_id"?: string,"updated_at"?: string,"void_reason"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "customers_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "platform_tenants"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "customers_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "tenants"
      referencedColumns: ["id"]
    }
                  ]
                },"documents": {
                  Row: {
                    "created_at": string,"deleted_at": string | null,"doc_type": string,"driver_id": string | null,"expires_on": string | null,"file_path": string | null,"id": string,"issued_on": string | null,"issuing_authority": string | null,"notes": string | null,"number": string | null,"owner_kind": Database["public"]['Enums']["doc_owner"],"renewal_cost": number | null,"tenant_id": string,"updated_at": string,"vehicle_id": string | null,"void_reason": string | null
                  }
                  Insert: {
                    "created_at"?: string,"deleted_at"?: string | null,"doc_type": string,"driver_id"?: string | null,"expires_on"?: string | null,"file_path"?: string | null,"id"?: string,"issued_on"?: string | null,"issuing_authority"?: string | null,"notes"?: string | null,"number"?: string | null,"owner_kind": Database["public"]['Enums']["doc_owner"],"renewal_cost"?: number | null,"tenant_id": string,"updated_at"?: string,"vehicle_id"?: string | null,"void_reason"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"deleted_at"?: string | null,"doc_type"?: string,"driver_id"?: string | null,"expires_on"?: string | null,"file_path"?: string | null,"id"?: string,"issued_on"?: string | null,"issuing_authority"?: string | null,"notes"?: string | null,"number"?: string | null,"owner_kind"?: Database["public"]['Enums']["doc_owner"],"renewal_cost"?: number | null,"tenant_id"?: string,"updated_at"?: string,"vehicle_id"?: string | null,"void_reason"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "documents_driver_fk"
      columns: ["tenant_id","driver_id"]
isOneToOne: false
      referencedRelation: "drivers"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "documents_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "platform_tenants"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "documents_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "tenants"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "documents_vehicle_fk"
      columns: ["tenant_id","vehicle_id"]
isOneToOne: false
      referencedRelation: "vehicle_compliance"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "documents_vehicle_fk"
      columns: ["tenant_id","vehicle_id"]
isOneToOne: false
      referencedRelation: "vehicle_inventory"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "documents_vehicle_fk"
      columns: ["tenant_id","vehicle_id"]
isOneToOne: false
      referencedRelation: "vehicle_pnl"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "documents_vehicle_fk"
      columns: ["tenant_id","vehicle_id"]
isOneToOne: false
      referencedRelation: "vehicles"
      referencedColumns: ["tenant_id","id"]
    }
                  ]
                },"driver_float": {
                  Row: {
                    "amount": number,"balance_after": number,"created_at": string,"created_by": string | null,"deleted_at": string | null,"driver_id": string,"expense_id": string | null,"id": string,"kind": Database["public"]['Enums']["float_kind"],"note": string | null,"occurred_on": string,"tenant_id": string,"trip_id": string | null,"updated_at": string,"void_reason": string | null
                  }
                  Insert: {
                    "amount": number,"balance_after"?: number,"created_at"?: string,"created_by"?: string | null,"deleted_at"?: string | null,"driver_id": string,"expense_id"?: string | null,"id"?: string,"kind": Database["public"]['Enums']["float_kind"],"note"?: string | null,"occurred_on"?: string,"tenant_id": string,"trip_id"?: string | null,"updated_at"?: string,"void_reason"?: string | null
                  }
                  Update: {
                    "amount"?: number,"balance_after"?: number,"created_at"?: string,"created_by"?: string | null,"deleted_at"?: string | null,"driver_id"?: string,"expense_id"?: string | null,"id"?: string,"kind"?: Database["public"]['Enums']["float_kind"],"note"?: string | null,"occurred_on"?: string,"tenant_id"?: string,"trip_id"?: string | null,"updated_at"?: string,"void_reason"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "driver_float_driver_fk"
      columns: ["tenant_id","driver_id"]
isOneToOne: false
      referencedRelation: "drivers"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "driver_float_expense_fk"
      columns: ["tenant_id","expense_id"]
isOneToOne: false
      referencedRelation: "expenses"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "driver_float_expense_fk"
      columns: ["tenant_id","expense_id"]
isOneToOne: false
      referencedRelation: "operating_costs"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "driver_float_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "platform_tenants"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "driver_float_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "tenants"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "driver_float_trip_fk"
      columns: ["tenant_id","trip_id"]
isOneToOne: false
      referencedRelation: "trip_margin"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "driver_float_trip_fk"
      columns: ["tenant_id","trip_id"]
isOneToOne: false
      referencedRelation: "trips"
      referencedColumns: ["tenant_id","id"]
    }
                  ]
                },"drivers": {
                  Row: {
                    "alt_phone": string | null,"base_salary": number,"code": string,"created_at": string,"date_of_birth": string | null,"default_vehicle_id": string | null,"deleted_at": string | null,"emergency_name": string | null,"emergency_phone": string | null,"float_balance": number,"full_name": string,"id": string,"join_date": string | null,"language": string,"licence_classes": string | null,"licence_no": string | null,"nationality": string | null,"overtime_rate": number,"per_diem": number,"per_km_rate": number,"per_trip_rate": number,"phone": string,"photo_url": string | null,"profile_id": string | null,"sponsor_entity": string | null,"status": Database["public"]['Enums']["driver_status"],"tenant_id": string,"updated_at": string,"void_reason": string | null
                  }
                  Insert: {
                    "alt_phone"?: string | null,"base_salary"?: number,"code": string,"created_at"?: string,"date_of_birth"?: string | null,"default_vehicle_id"?: string | null,"deleted_at"?: string | null,"emergency_name"?: string | null,"emergency_phone"?: string | null,"float_balance"?: number,"full_name": string,"id"?: string,"join_date"?: string | null,"language"?: string,"licence_classes"?: string | null,"licence_no"?: string | null,"nationality"?: string | null,"overtime_rate"?: number,"per_diem"?: number,"per_km_rate"?: number,"per_trip_rate"?: number,"phone": string,"photo_url"?: string | null,"profile_id"?: string | null,"sponsor_entity"?: string | null,"status"?: Database["public"]['Enums']["driver_status"],"tenant_id": string,"updated_at"?: string,"void_reason"?: string | null
                  }
                  Update: {
                    "alt_phone"?: string | null,"base_salary"?: number,"code"?: string,"created_at"?: string,"date_of_birth"?: string | null,"default_vehicle_id"?: string | null,"deleted_at"?: string | null,"emergency_name"?: string | null,"emergency_phone"?: string | null,"float_balance"?: number,"full_name"?: string,"id"?: string,"join_date"?: string | null,"language"?: string,"licence_classes"?: string | null,"licence_no"?: string | null,"nationality"?: string | null,"overtime_rate"?: number,"per_diem"?: number,"per_km_rate"?: number,"per_trip_rate"?: number,"phone"?: string,"photo_url"?: string | null,"profile_id"?: string | null,"sponsor_entity"?: string | null,"status"?: Database["public"]['Enums']["driver_status"],"tenant_id"?: string,"updated_at"?: string,"void_reason"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "drivers_default_vehicle_fk"
      columns: ["tenant_id","default_vehicle_id"]
isOneToOne: false
      referencedRelation: "vehicle_compliance"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "drivers_default_vehicle_fk"
      columns: ["tenant_id","default_vehicle_id"]
isOneToOne: false
      referencedRelation: "vehicle_inventory"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "drivers_default_vehicle_fk"
      columns: ["tenant_id","default_vehicle_id"]
isOneToOne: false
      referencedRelation: "vehicle_pnl"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "drivers_default_vehicle_fk"
      columns: ["tenant_id","default_vehicle_id"]
isOneToOne: false
      referencedRelation: "vehicles"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "drivers_profile_id_fkey"
      columns: ["profile_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "drivers_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "platform_tenants"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "drivers_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "tenants"
      referencedColumns: ["id"]
    }
                  ]
                },"entry_disputes": {
                  Row: {
                    "created_at": string,"id": string,"raised_by": string | null,"raised_name": string | null,"reason": string,"record_id": string,"responded_at": string | null,"responded_by": string | null,"response": string | null,"status": Database["public"]['Enums']["dispute_status"],"table_name": string,"tenant_id": string,"updated_at": string
                  }
                  Insert: {
                    "created_at"?: string,"id"?: string,"raised_by"?: string | null,"raised_name"?: string | null,"reason": string,"record_id": string,"responded_at"?: string | null,"responded_by"?: string | null,"response"?: string | null,"status"?: Database["public"]['Enums']["dispute_status"],"table_name": string,"tenant_id": string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"raised_by"?: string | null,"raised_name"?: string | null,"reason"?: string,"record_id"?: string,"responded_at"?: string | null,"responded_by"?: string | null,"response"?: string | null,"status"?: Database["public"]['Enums']["dispute_status"],"table_name"?: string,"tenant_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "entry_disputes_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "platform_tenants"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "entry_disputes_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "tenants"
      referencedColumns: ["id"]
    }
                  ]
                },"expense_categories": {
                  Row: {
                    "account_code": string | null,"code": string,"id": string,"is_overhead": boolean,"label": string,"sort_order": number,"tenant_id": string
                  }
                  Insert: {
                    "account_code"?: string | null,"code": string,"id"?: string,"is_overhead"?: boolean,"label": string,"sort_order"?: number,"tenant_id": string
                  }
                  Update: {
                    "account_code"?: string | null,"code"?: string,"id"?: string,"is_overhead"?: boolean,"label"?: string,"sort_order"?: number,"tenant_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "expense_categories_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "platform_tenants"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "expense_categories_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "tenants"
      referencedColumns: ["id"]
    }
                  ]
                },"expenses": {
                  Row: {
                    "amount": number,"approved_at": string | null,"approved_by": string | null,"base_amount": number | null,"category_id": string | null,"created_at": string,"currency": string,"deleted_at": string | null,"description": string,"driver_id": string | null,"fx_rate": number,"id": string,"method": Database["public"]['Enums']["pay_method"],"receipt_path": string | null,"rejection_reason": string | null,"spent_on": string,"status": Database["public"]['Enums']["expense_status"],"submitted_by": string | null,"tenant_id": string,"trip_id": string | null,"updated_at": string,"vehicle_id": string | null,"vendor_id": string | null,"void_reason": string | null
                  }
                  Insert: {
                    "amount": number,"approved_at"?: string | null,"approved_by"?: string | null,"base_amount"?: never,"category_id"?: string | null,"created_at"?: string,"currency"?: string,"deleted_at"?: string | null,"description": string,"driver_id"?: string | null,"fx_rate"?: number,"id"?: string,"method"?: Database["public"]['Enums']["pay_method"],"receipt_path"?: string | null,"rejection_reason"?: string | null,"spent_on"?: string,"status"?: Database["public"]['Enums']["expense_status"],"submitted_by"?: string | null,"tenant_id": string,"trip_id"?: string | null,"updated_at"?: string,"vehicle_id"?: string | null,"vendor_id"?: string | null,"void_reason"?: string | null
                  }
                  Update: {
                    "amount"?: number,"approved_at"?: string | null,"approved_by"?: string | null,"base_amount"?: never,"category_id"?: string | null,"created_at"?: string,"currency"?: string,"deleted_at"?: string | null,"description"?: string,"driver_id"?: string | null,"fx_rate"?: number,"id"?: string,"method"?: Database["public"]['Enums']["pay_method"],"receipt_path"?: string | null,"rejection_reason"?: string | null,"spent_on"?: string,"status"?: Database["public"]['Enums']["expense_status"],"submitted_by"?: string | null,"tenant_id"?: string,"trip_id"?: string | null,"updated_at"?: string,"vehicle_id"?: string | null,"vendor_id"?: string | null,"void_reason"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "expenses_category_fk"
      columns: ["tenant_id","category_id"]
isOneToOne: false
      referencedRelation: "expense_categories"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "expenses_driver_fk"
      columns: ["tenant_id","driver_id"]
isOneToOne: false
      referencedRelation: "drivers"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "expenses_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "platform_tenants"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "expenses_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "tenants"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "expenses_trip_fk"
      columns: ["tenant_id","trip_id"]
isOneToOne: false
      referencedRelation: "trip_margin"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "expenses_trip_fk"
      columns: ["tenant_id","trip_id"]
isOneToOne: false
      referencedRelation: "trips"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "expenses_vehicle_fk"
      columns: ["tenant_id","vehicle_id"]
isOneToOne: false
      referencedRelation: "vehicle_compliance"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "expenses_vehicle_fk"
      columns: ["tenant_id","vehicle_id"]
isOneToOne: false
      referencedRelation: "vehicle_inventory"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "expenses_vehicle_fk"
      columns: ["tenant_id","vehicle_id"]
isOneToOne: false
      referencedRelation: "vehicle_pnl"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "expenses_vehicle_fk"
      columns: ["tenant_id","vehicle_id"]
isOneToOne: false
      referencedRelation: "vehicles"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "expenses_vendor_fk"
      columns: ["tenant_id","vendor_id"]
isOneToOne: false
      referencedRelation: "vendors"
      referencedColumns: ["tenant_id","id"]
    }
                  ]
                },"fuel_logs": {
                  Row: {
                    "amount": number,"anomaly_note": string | null,"created_at": string,"deleted_at": string | null,"driver_id": string | null,"filled_at": string,"id": string,"is_anomaly": boolean,"km_since_last": number | null,"l_per_100km": number | null,"litres": number,"odometer": number | null,"receipt_path": string | null,"station": string | null,"tenant_id": string,"trip_id": string | null,"unit_price": number,"updated_at": string,"variance_pct": number | null,"vehicle_id": string,"void_reason": string | null
                  }
                  Insert: {
                    "amount"?: number,"anomaly_note"?: string | null,"created_at"?: string,"deleted_at"?: string | null,"driver_id"?: string | null,"filled_at"?: string,"id"?: string,"is_anomaly"?: boolean,"km_since_last"?: number | null,"l_per_100km"?: number | null,"litres": number,"odometer"?: number | null,"receipt_path"?: string | null,"station"?: string | null,"tenant_id": string,"trip_id"?: string | null,"unit_price"?: number,"updated_at"?: string,"variance_pct"?: number | null,"vehicle_id": string,"void_reason"?: string | null
                  }
                  Update: {
                    "amount"?: number,"anomaly_note"?: string | null,"created_at"?: string,"deleted_at"?: string | null,"driver_id"?: string | null,"filled_at"?: string,"id"?: string,"is_anomaly"?: boolean,"km_since_last"?: number | null,"l_per_100km"?: number | null,"litres"?: number,"odometer"?: number | null,"receipt_path"?: string | null,"station"?: string | null,"tenant_id"?: string,"trip_id"?: string | null,"unit_price"?: number,"updated_at"?: string,"variance_pct"?: number | null,"vehicle_id"?: string,"void_reason"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "fuel_driver_fk"
      columns: ["tenant_id","driver_id"]
isOneToOne: false
      referencedRelation: "drivers"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "fuel_logs_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "platform_tenants"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "fuel_logs_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "tenants"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "fuel_trip_fk"
      columns: ["tenant_id","trip_id"]
isOneToOne: false
      referencedRelation: "trip_margin"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "fuel_trip_fk"
      columns: ["tenant_id","trip_id"]
isOneToOne: false
      referencedRelation: "trips"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "fuel_vehicle_fk"
      columns: ["tenant_id","vehicle_id"]
isOneToOne: false
      referencedRelation: "vehicle_compliance"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "fuel_vehicle_fk"
      columns: ["tenant_id","vehicle_id"]
isOneToOne: false
      referencedRelation: "vehicle_inventory"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "fuel_vehicle_fk"
      columns: ["tenant_id","vehicle_id"]
isOneToOne: false
      referencedRelation: "vehicle_pnl"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "fuel_vehicle_fk"
      columns: ["tenant_id","vehicle_id"]
isOneToOne: false
      referencedRelation: "vehicles"
      referencedColumns: ["tenant_id","id"]
    }
                  ]
                },"invoice_lines": {
                  Row: {
                    "amount": number,"description": string,"id": string,"invoice_id": string,"quantity": number,"sort_order": number,"tenant_id": string,"trip_id": string | null,"unit_price": number
                  }
                  Insert: {
                    "amount"?: number,"description": string,"id"?: string,"invoice_id": string,"quantity"?: number,"sort_order"?: number,"tenant_id": string,"trip_id"?: string | null,"unit_price"?: number
                  }
                  Update: {
                    "amount"?: number,"description"?: string,"id"?: string,"invoice_id"?: string,"quantity"?: number,"sort_order"?: number,"tenant_id"?: string,"trip_id"?: string | null,"unit_price"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "invoice_lines_invoice_fk"
      columns: ["tenant_id","invoice_id"]
isOneToOne: false
      referencedRelation: "invoices"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "invoice_lines_invoice_fk"
      columns: ["tenant_id","invoice_id"]
isOneToOne: false
      referencedRelation: "receivables_aging"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "invoice_lines_invoice_fk"
      columns: ["tenant_id","invoice_id"]
isOneToOne: false
      referencedRelation: "revenue_lines"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "invoice_lines_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "platform_tenants"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "invoice_lines_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "tenants"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "invoice_lines_trip_fk"
      columns: ["tenant_id","trip_id"]
isOneToOne: false
      referencedRelation: "trip_margin"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "invoice_lines_trip_fk"
      columns: ["tenant_id","trip_id"]
isOneToOne: false
      referencedRelation: "trips"
      referencedColumns: ["tenant_id","id"]
    }
                  ]
                },"invoices": {
                  Row: {
                    "created_at": string,"currency": string,"customer_id": string,"deleted_at": string | null,"due_on": string,"id": string,"invoice_no": string,"issued_on": string,"notes": string | null,"paid_amount": number,"sent_at": string | null,"status": Database["public"]['Enums']["invoice_status"],"subtotal": number,"tax_amount": number,"tax_rate": number,"tenant_id": string,"total": number,"updated_at": string,"void_reason": string | null
                  }
                  Insert: {
                    "created_at"?: string,"currency"?: string,"customer_id": string,"deleted_at"?: string | null,"due_on"?: string,"id"?: string,"invoice_no": string,"issued_on"?: string,"notes"?: string | null,"paid_amount"?: number,"sent_at"?: string | null,"status"?: Database["public"]['Enums']["invoice_status"],"subtotal"?: number,"tax_amount"?: number,"tax_rate"?: number,"tenant_id": string,"total"?: number,"updated_at"?: string,"void_reason"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"currency"?: string,"customer_id"?: string,"deleted_at"?: string | null,"due_on"?: string,"id"?: string,"invoice_no"?: string,"issued_on"?: string,"notes"?: string | null,"paid_amount"?: number,"sent_at"?: string | null,"status"?: Database["public"]['Enums']["invoice_status"],"subtotal"?: number,"tax_amount"?: number,"tax_rate"?: number,"tenant_id"?: string,"total"?: number,"updated_at"?: string,"void_reason"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "invoices_customer_fk"
      columns: ["tenant_id","customer_id"]
isOneToOne: false
      referencedRelation: "customer_pnl"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "invoices_customer_fk"
      columns: ["tenant_id","customer_id"]
isOneToOne: false
      referencedRelation: "customers"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "invoices_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "platform_tenants"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "invoices_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "tenants"
      referencedColumns: ["id"]
    }
                  ]
                },"journal_entries": {
                  Row: {
                    "bill_id": string | null,"created_at": string,"deleted_at": string | null,"entry_date": string,"entry_no": string,"expense_id": string | null,"fuel_id": string | null,"id": string,"invoice_id": string | null,"memo": string | null,"payment_id": string | null,"posted_at": string | null,"posted_by": string | null,"reference": string | null,"reverses_id": string | null,"source": Database["public"]['Enums']["journal_source"],"status": Database["public"]['Enums']["journal_status"],"tenant_id": string,"total_credit": number,"total_debit": number,"trip_id": string | null,"updated_at": string,"void_reason": string | null
                  }
                  Insert: {
                    "bill_id"?: string | null,"created_at"?: string,"deleted_at"?: string | null,"entry_date"?: string,"entry_no": string,"expense_id"?: string | null,"fuel_id"?: string | null,"id"?: string,"invoice_id"?: string | null,"memo"?: string | null,"payment_id"?: string | null,"posted_at"?: string | null,"posted_by"?: string | null,"reference"?: string | null,"reverses_id"?: string | null,"source"?: Database["public"]['Enums']["journal_source"],"status"?: Database["public"]['Enums']["journal_status"],"tenant_id": string,"total_credit"?: number,"total_debit"?: number,"trip_id"?: string | null,"updated_at"?: string,"void_reason"?: string | null
                  }
                  Update: {
                    "bill_id"?: string | null,"created_at"?: string,"deleted_at"?: string | null,"entry_date"?: string,"entry_no"?: string,"expense_id"?: string | null,"fuel_id"?: string | null,"id"?: string,"invoice_id"?: string | null,"memo"?: string | null,"payment_id"?: string | null,"posted_at"?: string | null,"posted_by"?: string | null,"reference"?: string | null,"reverses_id"?: string | null,"source"?: Database["public"]['Enums']["journal_source"],"status"?: Database["public"]['Enums']["journal_status"],"tenant_id"?: string,"total_credit"?: number,"total_debit"?: number,"trip_id"?: string | null,"updated_at"?: string,"void_reason"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "je_bill_fk"
      columns: ["tenant_id","bill_id"]
isOneToOne: false
      referencedRelation: "payables_aging"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "je_bill_fk"
      columns: ["tenant_id","bill_id"]
isOneToOne: false
      referencedRelation: "supplier_bills"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "je_expense_fk"
      columns: ["tenant_id","expense_id"]
isOneToOne: false
      referencedRelation: "expenses"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "je_expense_fk"
      columns: ["tenant_id","expense_id"]
isOneToOne: false
      referencedRelation: "operating_costs"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "je_fuel_fk"
      columns: ["tenant_id","fuel_id"]
isOneToOne: false
      referencedRelation: "fuel_logs"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "je_invoice_fk"
      columns: ["tenant_id","invoice_id"]
isOneToOne: false
      referencedRelation: "invoices"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "je_invoice_fk"
      columns: ["tenant_id","invoice_id"]
isOneToOne: false
      referencedRelation: "receivables_aging"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "je_invoice_fk"
      columns: ["tenant_id","invoice_id"]
isOneToOne: false
      referencedRelation: "revenue_lines"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "je_payment_fk"
      columns: ["tenant_id","payment_id"]
isOneToOne: false
      referencedRelation: "payments"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "je_reverses_fk"
      columns: ["tenant_id","reverses_id"]
isOneToOne: false
      referencedRelation: "journal_entries"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "je_trip_fk"
      columns: ["tenant_id","trip_id"]
isOneToOne: false
      referencedRelation: "trip_margin"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "je_trip_fk"
      columns: ["tenant_id","trip_id"]
isOneToOne: false
      referencedRelation: "trips"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "journal_entries_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "platform_tenants"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "journal_entries_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "tenants"
      referencedColumns: ["id"]
    }
                  ]
                },"journal_lines": {
                  Row: {
                    "account_id": string,"credit": number,"customer_id": string | null,"debit": number,"driver_id": string | null,"entry_id": string,"id": string,"memo": string | null,"sort_order": number,"tenant_id": string,"trip_id": string | null,"vehicle_id": string | null,"vendor_id": string | null
                  }
                  Insert: {
                    "account_id": string,"credit"?: number,"customer_id"?: string | null,"debit"?: number,"driver_id"?: string | null,"entry_id": string,"id"?: string,"memo"?: string | null,"sort_order"?: number,"tenant_id": string,"trip_id"?: string | null,"vehicle_id"?: string | null,"vendor_id"?: string | null
                  }
                  Update: {
                    "account_id"?: string,"credit"?: number,"customer_id"?: string | null,"debit"?: number,"driver_id"?: string | null,"entry_id"?: string,"id"?: string,"memo"?: string | null,"sort_order"?: number,"tenant_id"?: string,"trip_id"?: string | null,"vehicle_id"?: string | null,"vendor_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "jl_account_fk"
      columns: ["tenant_id","account_id"]
isOneToOne: false
      referencedRelation: "accounts"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "jl_customer_fk"
      columns: ["tenant_id","customer_id"]
isOneToOne: false
      referencedRelation: "customer_pnl"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "jl_customer_fk"
      columns: ["tenant_id","customer_id"]
isOneToOne: false
      referencedRelation: "customers"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "jl_driver_fk"
      columns: ["tenant_id","driver_id"]
isOneToOne: false
      referencedRelation: "drivers"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "jl_entry_fk"
      columns: ["tenant_id","entry_id"]
isOneToOne: false
      referencedRelation: "journal_entries"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "jl_trip_fk"
      columns: ["tenant_id","trip_id"]
isOneToOne: false
      referencedRelation: "trip_margin"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "jl_trip_fk"
      columns: ["tenant_id","trip_id"]
isOneToOne: false
      referencedRelation: "trips"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "jl_vehicle_fk"
      columns: ["tenant_id","vehicle_id"]
isOneToOne: false
      referencedRelation: "vehicle_compliance"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "jl_vehicle_fk"
      columns: ["tenant_id","vehicle_id"]
isOneToOne: false
      referencedRelation: "vehicle_inventory"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "jl_vehicle_fk"
      columns: ["tenant_id","vehicle_id"]
isOneToOne: false
      referencedRelation: "vehicle_pnl"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "jl_vehicle_fk"
      columns: ["tenant_id","vehicle_id"]
isOneToOne: false
      referencedRelation: "vehicles"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "jl_vendor_fk"
      columns: ["tenant_id","vendor_id"]
isOneToOne: false
      referencedRelation: "vendors"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "journal_lines_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "platform_tenants"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "journal_lines_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "tenants"
      referencedColumns: ["id"]
    }
                  ]
                },"maintenance": {
                  Row: {
                    "completed_at": string | null,"created_at": string,"deleted_at": string | null,"description": string | null,"downtime_hours": number,"id": string,"in_house": boolean,"kind": Database["public"]['Enums']["maint_kind"],"labour_cost": number,"odometer": number | null,"parts_cost": number,"scheduled_for": string | null,"started_at": string | null,"status": Database["public"]['Enums']["maint_status"],"tenant_id": string,"title": string,"updated_at": string,"vehicle_id": string,"void_reason": string | null,"workshop": string | null
                  }
                  Insert: {
                    "completed_at"?: string | null,"created_at"?: string,"deleted_at"?: string | null,"description"?: string | null,"downtime_hours"?: number,"id"?: string,"in_house"?: boolean,"kind"?: Database["public"]['Enums']["maint_kind"],"labour_cost"?: number,"odometer"?: number | null,"parts_cost"?: number,"scheduled_for"?: string | null,"started_at"?: string | null,"status"?: Database["public"]['Enums']["maint_status"],"tenant_id": string,"title": string,"updated_at"?: string,"vehicle_id": string,"void_reason"?: string | null,"workshop"?: string | null
                  }
                  Update: {
                    "completed_at"?: string | null,"created_at"?: string,"deleted_at"?: string | null,"description"?: string | null,"downtime_hours"?: number,"id"?: string,"in_house"?: boolean,"kind"?: Database["public"]['Enums']["maint_kind"],"labour_cost"?: number,"odometer"?: number | null,"parts_cost"?: number,"scheduled_for"?: string | null,"started_at"?: string | null,"status"?: Database["public"]['Enums']["maint_status"],"tenant_id"?: string,"title"?: string,"updated_at"?: string,"vehicle_id"?: string,"void_reason"?: string | null,"workshop"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "maintenance_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "platform_tenants"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "maintenance_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "tenants"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "maintenance_vehicle_fk"
      columns: ["tenant_id","vehicle_id"]
isOneToOne: false
      referencedRelation: "vehicle_compliance"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "maintenance_vehicle_fk"
      columns: ["tenant_id","vehicle_id"]
isOneToOne: false
      referencedRelation: "vehicle_inventory"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "maintenance_vehicle_fk"
      columns: ["tenant_id","vehicle_id"]
isOneToOne: false
      referencedRelation: "vehicle_pnl"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "maintenance_vehicle_fk"
      columns: ["tenant_id","vehicle_id"]
isOneToOne: false
      referencedRelation: "vehicles"
      referencedColumns: ["tenant_id","id"]
    }
                  ]
                },"nav_preferences": {
                  Row: {
                    "created_at": string,"id": string,"layout": NonNullable<Json>,"profile_id": string,"tenant_id": string,"updated_at": string
                  }
                  Insert: {
                    "created_at"?: string,"id"?: string,"layout"?: NonNullable<Json>,"profile_id": string,"tenant_id": string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"layout"?: NonNullable<Json>,"profile_id"?: string,"tenant_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "nav_preferences_profile_fk"
      columns: ["tenant_id","profile_id"]
isOneToOne: true
      referencedRelation: "profiles"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "nav_preferences_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "platform_tenants"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "nav_preferences_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "tenants"
      referencedColumns: ["id"]
    }
                  ]
                },"partner_transactions": {
                  Row: {
                    "amount": number,"created_at": string,"created_by": string | null,"deleted_at": string | null,"id": string,"is_reversal": boolean,"kind": Database["public"]['Enums']["partner_txn"],"note": string | null,"occurred_on": string,"partner_id": string,"period_id": string | null,"reverses_id": string | null,"tenant_id": string,"updated_at": string,"void_reason": string | null
                  }
                  Insert: {
                    "amount": number,"created_at"?: string,"created_by"?: string | null,"deleted_at"?: string | null,"id"?: string,"is_reversal"?: boolean,"kind": Database["public"]['Enums']["partner_txn"],"note"?: string | null,"occurred_on"?: string,"partner_id": string,"period_id"?: string | null,"reverses_id"?: string | null,"tenant_id": string,"updated_at"?: string,"void_reason"?: string | null
                  }
                  Update: {
                    "amount"?: number,"created_at"?: string,"created_by"?: string | null,"deleted_at"?: string | null,"id"?: string,"is_reversal"?: boolean,"kind"?: Database["public"]['Enums']["partner_txn"],"note"?: string | null,"occurred_on"?: string,"partner_id"?: string,"period_id"?: string | null,"reverses_id"?: string | null,"tenant_id"?: string,"updated_at"?: string,"void_reason"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "partner_transactions_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "platform_tenants"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "partner_transactions_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "tenants"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "partner_txn_partner_fk"
      columns: ["tenant_id","partner_id"]
isOneToOne: false
      referencedRelation: "partner_statements"
      referencedColumns: ["tenant_id","partner_id"]
    },{
      foreignKeyName: "partner_txn_partner_fk"
      columns: ["tenant_id","partner_id"]
isOneToOne: false
      referencedRelation: "partners"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "partner_txn_period_fk"
      columns: ["tenant_id","period_id"]
isOneToOne: false
      referencedRelation: "periods"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "partner_txn_reverses_fk"
      columns: ["tenant_id","reverses_id"]
isOneToOne: false
      referencedRelation: "partner_transactions"
      referencedColumns: ["tenant_id","id"]
    }
                  ]
                },"partners": {
                  Row: {
                    "created_at": string,"deleted_at": string | null,"email": string | null,"id": string,"is_active": boolean,"joined_on": string | null,"monthly_salary": number,"name": string,"ownership_pct": number,"phone": string | null,"profile_id": string | null,"tenant_id": string,"updated_at": string,"void_reason": string | null
                  }
                  Insert: {
                    "created_at"?: string,"deleted_at"?: string | null,"email"?: string | null,"id"?: string,"is_active"?: boolean,"joined_on"?: string | null,"monthly_salary"?: number,"name": string,"ownership_pct"?: number,"phone"?: string | null,"profile_id"?: string | null,"tenant_id": string,"updated_at"?: string,"void_reason"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"deleted_at"?: string | null,"email"?: string | null,"id"?: string,"is_active"?: boolean,"joined_on"?: string | null,"monthly_salary"?: number,"name"?: string,"ownership_pct"?: number,"phone"?: string | null,"profile_id"?: string | null,"tenant_id"?: string,"updated_at"?: string,"void_reason"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "partners_profile_id_fkey"
      columns: ["profile_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "partners_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "platform_tenants"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "partners_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "tenants"
      referencedColumns: ["id"]
    }
                  ]
                },"payments": {
                  Row: {
                    "amount": number,"created_at": string,"deleted_at": string | null,"id": string,"invoice_id": string,"method": string,"note": string | null,"received_on": string,"reference": string | null,"tenant_id": string,"updated_at": string,"void_reason": string | null
                  }
                  Insert: {
                    "amount": number,"created_at"?: string,"deleted_at"?: string | null,"id"?: string,"invoice_id": string,"method"?: string,"note"?: string | null,"received_on"?: string,"reference"?: string | null,"tenant_id": string,"updated_at"?: string,"void_reason"?: string | null
                  }
                  Update: {
                    "amount"?: number,"created_at"?: string,"deleted_at"?: string | null,"id"?: string,"invoice_id"?: string,"method"?: string,"note"?: string | null,"received_on"?: string,"reference"?: string | null,"tenant_id"?: string,"updated_at"?: string,"void_reason"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "payments_invoice_fk"
      columns: ["tenant_id","invoice_id"]
isOneToOne: false
      referencedRelation: "invoices"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "payments_invoice_fk"
      columns: ["tenant_id","invoice_id"]
isOneToOne: false
      referencedRelation: "receivables_aging"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "payments_invoice_fk"
      columns: ["tenant_id","invoice_id"]
isOneToOne: false
      referencedRelation: "revenue_lines"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "payments_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "platform_tenants"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "payments_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "tenants"
      referencedColumns: ["id"]
    }
                  ]
                },"period_approvals": {
                  Row: {
                    "approved": boolean | null,"approved_at": string | null,"comment": string | null,"created_at": string,"id": string,"partner_id": string,"period_id": string,"tenant_id": string
                  }
                  Insert: {
                    "approved"?: boolean | null,"approved_at"?: string | null,"comment"?: string | null,"created_at"?: string,"id"?: string,"partner_id": string,"period_id": string,"tenant_id": string
                  }
                  Update: {
                    "approved"?: boolean | null,"approved_at"?: string | null,"comment"?: string | null,"created_at"?: string,"id"?: string,"partner_id"?: string,"period_id"?: string,"tenant_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "period_approvals_partner_fk"
      columns: ["tenant_id","partner_id"]
isOneToOne: false
      referencedRelation: "partner_statements"
      referencedColumns: ["tenant_id","partner_id"]
    },{
      foreignKeyName: "period_approvals_partner_fk"
      columns: ["tenant_id","partner_id"]
isOneToOne: false
      referencedRelation: "partners"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "period_approvals_period_fk"
      columns: ["tenant_id","period_id"]
isOneToOne: false
      referencedRelation: "periods"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "period_approvals_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "platform_tenants"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "period_approvals_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "tenants"
      referencedColumns: ["id"]
    }
                  ]
                },"periods": {
                  Row: {
                    "closed_at": string | null,"closed_by": string | null,"created_at": string,"ends_on": string,"expenses": number,"id": string,"month": number,"net_profit": number,"revenue": number,"starts_on": string,"status": Database["public"]['Enums']["period_status"],"tenant_id": string,"unreceipted": number,"updated_at": string,"year": number
                  }
                  Insert: {
                    "closed_at"?: string | null,"closed_by"?: string | null,"created_at"?: string,"ends_on": string,"expenses"?: number,"id"?: string,"month": number,"net_profit"?: number,"revenue"?: number,"starts_on": string,"status"?: Database["public"]['Enums']["period_status"],"tenant_id": string,"unreceipted"?: number,"updated_at"?: string,"year": number
                  }
                  Update: {
                    "closed_at"?: string | null,"closed_by"?: string | null,"created_at"?: string,"ends_on"?: string,"expenses"?: number,"id"?: string,"month"?: number,"net_profit"?: number,"revenue"?: number,"starts_on"?: string,"status"?: Database["public"]['Enums']["period_status"],"tenant_id"?: string,"unreceipted"?: number,"updated_at"?: string,"year"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "periods_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "platform_tenants"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "periods_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "tenants"
      referencedColumns: ["id"]
    }
                  ]
                },"platform_admins": {
                  Row: {
                    "created_at": string,"email": string,"full_name": string,"id": string,"is_active": boolean,"last_seen_at": string | null
                  }
                  Insert: {
                    "created_at"?: string,"email": string,"full_name": string,"id": string,"is_active"?: boolean,"last_seen_at"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"email"?: string,"full_name"?: string,"id"?: string,"is_active"?: boolean,"last_seen_at"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"po_lines": {
                  Row: {
                    "amount": number,"description": string,"id": string,"po_id": string,"quantity": number,"received_qty": number,"sort_order": number,"tenant_id": string,"unit_price": number
                  }
                  Insert: {
                    "amount"?: number,"description": string,"id"?: string,"po_id": string,"quantity"?: number,"received_qty"?: number,"sort_order"?: number,"tenant_id": string,"unit_price"?: number
                  }
                  Update: {
                    "amount"?: number,"description"?: string,"id"?: string,"po_id"?: string,"quantity"?: number,"received_qty"?: number,"sort_order"?: number,"tenant_id"?: string,"unit_price"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "po_lines_po_fk"
      columns: ["tenant_id","po_id"]
isOneToOne: false
      referencedRelation: "purchase_orders"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "po_lines_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "platform_tenants"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "po_lines_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "tenants"
      referencedColumns: ["id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "avatar_url": string | null,"created_at": string,"email": string | null,"full_name": string,"id": string,"is_active": boolean,"language": string,"last_seen_at": string | null,"phone": string | null,"role": Database["public"]['Enums']["user_role"],"tenant_id": string,"updated_at": string
                  }
                  Insert: {
                    "avatar_url"?: string | null,"created_at"?: string,"email"?: string | null,"full_name": string,"id": string,"is_active"?: boolean,"language"?: string,"last_seen_at"?: string | null,"phone"?: string | null,"role"?: Database["public"]['Enums']["user_role"],"tenant_id": string,"updated_at"?: string
                  }
                  Update: {
                    "avatar_url"?: string | null,"created_at"?: string,"email"?: string | null,"full_name"?: string,"id"?: string,"is_active"?: boolean,"language"?: string,"last_seen_at"?: string | null,"phone"?: string | null,"role"?: Database["public"]['Enums']["user_role"],"tenant_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "profiles_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "platform_tenants"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "profiles_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "tenants"
      referencedColumns: ["id"]
    }
                  ]
                },"purchase_orders": {
                  Row: {
                    "created_at": string,"deleted_at": string | null,"expected_on": string | null,"id": string,"notes": string | null,"ordered_on": string,"po_no": string,"received_on": string | null,"status": Database["public"]['Enums']["po_status"],"subtotal": number,"tax_amount": number,"tenant_id": string,"total": number,"updated_at": string,"vehicle_id": string | null,"vendor_id": string,"void_reason": string | null
                  }
                  Insert: {
                    "created_at"?: string,"deleted_at"?: string | null,"expected_on"?: string | null,"id"?: string,"notes"?: string | null,"ordered_on"?: string,"po_no": string,"received_on"?: string | null,"status"?: Database["public"]['Enums']["po_status"],"subtotal"?: number,"tax_amount"?: number,"tenant_id": string,"total"?: number,"updated_at"?: string,"vehicle_id"?: string | null,"vendor_id": string,"void_reason"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"deleted_at"?: string | null,"expected_on"?: string | null,"id"?: string,"notes"?: string | null,"ordered_on"?: string,"po_no"?: string,"received_on"?: string | null,"status"?: Database["public"]['Enums']["po_status"],"subtotal"?: number,"tax_amount"?: number,"tenant_id"?: string,"total"?: number,"updated_at"?: string,"vehicle_id"?: string | null,"vendor_id"?: string,"void_reason"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "po_vehicle_fk"
      columns: ["tenant_id","vehicle_id"]
isOneToOne: false
      referencedRelation: "vehicle_compliance"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "po_vehicle_fk"
      columns: ["tenant_id","vehicle_id"]
isOneToOne: false
      referencedRelation: "vehicle_inventory"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "po_vehicle_fk"
      columns: ["tenant_id","vehicle_id"]
isOneToOne: false
      referencedRelation: "vehicle_pnl"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "po_vehicle_fk"
      columns: ["tenant_id","vehicle_id"]
isOneToOne: false
      referencedRelation: "vehicles"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "po_vendor_fk"
      columns: ["tenant_id","vendor_id"]
isOneToOne: false
      referencedRelation: "vendors"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "purchase_orders_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "platform_tenants"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "purchase_orders_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "tenants"
      referencedColumns: ["id"]
    }
                  ]
                },"quotation_lines": {
                  Row: {
                    "amount": number,"description": string,"id": string,"quantity": number,"quote_id": string,"sort_order": number,"tenant_id": string,"unit_price": number
                  }
                  Insert: {
                    "amount"?: number,"description": string,"id"?: string,"quantity"?: number,"quote_id": string,"sort_order"?: number,"tenant_id": string,"unit_price"?: number
                  }
                  Update: {
                    "amount"?: number,"description"?: string,"id"?: string,"quantity"?: number,"quote_id"?: string,"sort_order"?: number,"tenant_id"?: string,"unit_price"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "quotation_lines_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "platform_tenants"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "quotation_lines_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "tenants"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "quote_lines_quote_fk"
      columns: ["tenant_id","quote_id"]
isOneToOne: false
      referencedRelation: "quotation_pipeline"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "quote_lines_quote_fk"
      columns: ["tenant_id","quote_id"]
isOneToOne: false
      referencedRelation: "quotations"
      referencedColumns: ["tenant_id","id"]
    }
                  ]
                },"quotations": {
                  Row: {
                    "cargo_type": string | null,"converted_trip_id": string | null,"created_at": string,"customer_id": string,"decided_on": string | null,"deleted_at": string | null,"destination": string | null,"id": string,"issued_on": string,"lost_reason": string | null,"notes": string | null,"origin": string | null,"quote_no": string,"status": Database["public"]['Enums']["quote_status"],"subtotal": number,"tax_amount": number,"tenant_id": string,"total": number,"updated_at": string,"valid_until": string,"void_reason": string | null
                  }
                  Insert: {
                    "cargo_type"?: string | null,"converted_trip_id"?: string | null,"created_at"?: string,"customer_id": string,"decided_on"?: string | null,"deleted_at"?: string | null,"destination"?: string | null,"id"?: string,"issued_on"?: string,"lost_reason"?: string | null,"notes"?: string | null,"origin"?: string | null,"quote_no": string,"status"?: Database["public"]['Enums']["quote_status"],"subtotal"?: number,"tax_amount"?: number,"tenant_id": string,"total"?: number,"updated_at"?: string,"valid_until"?: string,"void_reason"?: string | null
                  }
                  Update: {
                    "cargo_type"?: string | null,"converted_trip_id"?: string | null,"created_at"?: string,"customer_id"?: string,"decided_on"?: string | null,"deleted_at"?: string | null,"destination"?: string | null,"id"?: string,"issued_on"?: string,"lost_reason"?: string | null,"notes"?: string | null,"origin"?: string | null,"quote_no"?: string,"status"?: Database["public"]['Enums']["quote_status"],"subtotal"?: number,"tax_amount"?: number,"tenant_id"?: string,"total"?: number,"updated_at"?: string,"valid_until"?: string,"void_reason"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "quotations_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "platform_tenants"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "quotations_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "tenants"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "quotes_customer_fk"
      columns: ["tenant_id","customer_id"]
isOneToOne: false
      referencedRelation: "customer_pnl"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "quotes_customer_fk"
      columns: ["tenant_id","customer_id"]
isOneToOne: false
      referencedRelation: "customers"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "quotes_trip_fk"
      columns: ["tenant_id","converted_trip_id"]
isOneToOne: false
      referencedRelation: "trip_margin"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "quotes_trip_fk"
      columns: ["tenant_id","converted_trip_id"]
isOneToOne: false
      referencedRelation: "trips"
      referencedColumns: ["tenant_id","id"]
    }
                  ]
                },"rate_cards": {
                  Row: {
                    "basis": Database["public"]['Enums']["rate_basis"],"created_at": string,"currency": string,"customer_id": string,"deleted_at": string | null,"destination": string,"effective_from": string,"effective_to": string | null,"id": string,"is_active": boolean,"min_charge": number | null,"origin": string,"rate": number,"tenant_id": string,"updated_at": string,"void_reason": string | null
                  }
                  Insert: {
                    "basis"?: Database["public"]['Enums']["rate_basis"],"created_at"?: string,"currency"?: string,"customer_id": string,"deleted_at"?: string | null,"destination": string,"effective_from"?: string,"effective_to"?: string | null,"id"?: string,"is_active"?: boolean,"min_charge"?: number | null,"origin": string,"rate": number,"tenant_id": string,"updated_at"?: string,"void_reason"?: string | null
                  }
                  Update: {
                    "basis"?: Database["public"]['Enums']["rate_basis"],"created_at"?: string,"currency"?: string,"customer_id"?: string,"deleted_at"?: string | null,"destination"?: string,"effective_from"?: string,"effective_to"?: string | null,"id"?: string,"is_active"?: boolean,"min_charge"?: number | null,"origin"?: string,"rate"?: number,"tenant_id"?: string,"updated_at"?: string,"void_reason"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "rate_cards_customer_fk"
      columns: ["tenant_id","customer_id"]
isOneToOne: false
      referencedRelation: "customer_pnl"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "rate_cards_customer_fk"
      columns: ["tenant_id","customer_id"]
isOneToOne: false
      referencedRelation: "customers"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "rate_cards_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "platform_tenants"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "rate_cards_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "tenants"
      referencedColumns: ["id"]
    }
                  ]
                },"reserved_slugs": {
                  Row: {
                    "slug": string
                  }
                  Insert: {
                    "slug": string
                  }
                  Update: {
                    "slug"?: string
                  }
                  Relationships: [
                    
                  ]
                },"service_schedules": {
                  Row: {
                    "created_at": string,"deleted_at": string | null,"every_km": number | null,"every_months": number | null,"id": string,"label": string,"last_done_km": number | null,"last_done_on": string | null,"tenant_id": string,"updated_at": string,"vehicle_id": string,"void_reason": string | null
                  }
                  Insert: {
                    "created_at"?: string,"deleted_at"?: string | null,"every_km"?: number | null,"every_months"?: number | null,"id"?: string,"label": string,"last_done_km"?: number | null,"last_done_on"?: string | null,"tenant_id": string,"updated_at"?: string,"vehicle_id": string,"void_reason"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"deleted_at"?: string | null,"every_km"?: number | null,"every_months"?: number | null,"id"?: string,"label"?: string,"last_done_km"?: number | null,"last_done_on"?: string | null,"tenant_id"?: string,"updated_at"?: string,"vehicle_id"?: string,"void_reason"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "service_schedules_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "platform_tenants"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "service_schedules_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "tenants"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "service_schedules_vehicle_fk"
      columns: ["tenant_id","vehicle_id"]
isOneToOne: false
      referencedRelation: "vehicle_compliance"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "service_schedules_vehicle_fk"
      columns: ["tenant_id","vehicle_id"]
isOneToOne: false
      referencedRelation: "vehicle_inventory"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "service_schedules_vehicle_fk"
      columns: ["tenant_id","vehicle_id"]
isOneToOne: false
      referencedRelation: "vehicle_pnl"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "service_schedules_vehicle_fk"
      columns: ["tenant_id","vehicle_id"]
isOneToOne: false
      referencedRelation: "vehicles"
      referencedColumns: ["tenant_id","id"]
    }
                  ]
                },"supplier_bills": {
                  Row: {
                    "approved_at": string | null,"approved_by": string | null,"bill_date": string,"bill_no": string,"created_at": string,"deleted_at": string | null,"description": string | null,"due_date": string,"file_path": string | null,"id": string,"paid_amount": number,"payment_status": Database["public"]['Enums']["pay_status"],"rejection_reason": string | null,"status": Database["public"]['Enums']["bill_status"],"subtotal": number,"tax_amount": number,"tax_rate": number,"tenant_id": string,"total": number,"trip_id": string | null,"updated_at": string,"vehicle_id": string | null,"vendor_id": string,"vendor_ref": string | null,"void_reason": string | null
                  }
                  Insert: {
                    "approved_at"?: string | null,"approved_by"?: string | null,"bill_date"?: string,"bill_no": string,"created_at"?: string,"deleted_at"?: string | null,"description"?: string | null,"due_date"?: string,"file_path"?: string | null,"id"?: string,"paid_amount"?: number,"payment_status"?: Database["public"]['Enums']["pay_status"],"rejection_reason"?: string | null,"status"?: Database["public"]['Enums']["bill_status"],"subtotal"?: number,"tax_amount"?: number,"tax_rate"?: number,"tenant_id": string,"total"?: number,"trip_id"?: string | null,"updated_at"?: string,"vehicle_id"?: string | null,"vendor_id": string,"vendor_ref"?: string | null,"void_reason"?: string | null
                  }
                  Update: {
                    "approved_at"?: string | null,"approved_by"?: string | null,"bill_date"?: string,"bill_no"?: string,"created_at"?: string,"deleted_at"?: string | null,"description"?: string | null,"due_date"?: string,"file_path"?: string | null,"id"?: string,"paid_amount"?: number,"payment_status"?: Database["public"]['Enums']["pay_status"],"rejection_reason"?: string | null,"status"?: Database["public"]['Enums']["bill_status"],"subtotal"?: number,"tax_amount"?: number,"tax_rate"?: number,"tenant_id"?: string,"total"?: number,"trip_id"?: string | null,"updated_at"?: string,"vehicle_id"?: string | null,"vendor_id"?: string,"vendor_ref"?: string | null,"void_reason"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "bills_trip_fk"
      columns: ["tenant_id","trip_id"]
isOneToOne: false
      referencedRelation: "trip_margin"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "bills_trip_fk"
      columns: ["tenant_id","trip_id"]
isOneToOne: false
      referencedRelation: "trips"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "bills_vehicle_fk"
      columns: ["tenant_id","vehicle_id"]
isOneToOne: false
      referencedRelation: "vehicle_compliance"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "bills_vehicle_fk"
      columns: ["tenant_id","vehicle_id"]
isOneToOne: false
      referencedRelation: "vehicle_inventory"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "bills_vehicle_fk"
      columns: ["tenant_id","vehicle_id"]
isOneToOne: false
      referencedRelation: "vehicle_pnl"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "bills_vehicle_fk"
      columns: ["tenant_id","vehicle_id"]
isOneToOne: false
      referencedRelation: "vehicles"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "bills_vendor_fk"
      columns: ["tenant_id","vendor_id"]
isOneToOne: false
      referencedRelation: "vendors"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "supplier_bills_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "platform_tenants"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "supplier_bills_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "tenants"
      referencedColumns: ["id"]
    }
                  ]
                },"tenants": {
                  Row: {
                    "accent_color": string,"base_currency": string,"country": string,"created_at": string,"detention_free_hours": number,"id": string,"legal_name": string | null,"logo_url": string | null,"name": string,"plan": Database["public"]['Enums']["tenant_plan"],"receipt_threshold": number,"slug": string,"status": Database["public"]['Enums']["tenant_status"],"tax_label": string,"tax_number": string | null,"tax_rate": number,"timezone": string,"trade_licence": string | null,"updated_at": string,"vehicle_limit": number
                  }
                  Insert: {
                    "accent_color"?: string,"base_currency"?: string,"country"?: string,"created_at"?: string,"detention_free_hours"?: number,"id"?: string,"legal_name"?: string | null,"logo_url"?: string | null,"name": string,"plan"?: Database["public"]['Enums']["tenant_plan"],"receipt_threshold"?: number,"slug": string,"status"?: Database["public"]['Enums']["tenant_status"],"tax_label"?: string,"tax_number"?: string | null,"tax_rate"?: number,"timezone"?: string,"trade_licence"?: string | null,"updated_at"?: string,"vehicle_limit"?: number
                  }
                  Update: {
                    "accent_color"?: string,"base_currency"?: string,"country"?: string,"created_at"?: string,"detention_free_hours"?: number,"id"?: string,"legal_name"?: string | null,"logo_url"?: string | null,"name"?: string,"plan"?: Database["public"]['Enums']["tenant_plan"],"receipt_threshold"?: number,"slug"?: string,"status"?: Database["public"]['Enums']["tenant_status"],"tax_label"?: string,"tax_number"?: string | null,"tax_rate"?: number,"timezone"?: string,"trade_licence"?: string | null,"updated_at"?: string,"vehicle_limit"?: number
                  }
                  Relationships: [
                    
                  ]
                },"traffic_fines": {
                  Row: {
                    "amount": number,"black_points": number,"created_at": string,"deduct_from_driver": boolean,"deleted_at": string | null,"driver_id": string | null,"id": string,"location": string | null,"occurred_at": string,"offence": string | null,"plate": string,"reference": string | null,"status": Database["public"]['Enums']["fine_status"],"tenant_id": string,"trip_id": string | null,"updated_at": string,"vehicle_id": string | null,"void_reason": string | null
                  }
                  Insert: {
                    "amount"?: number,"black_points"?: number,"created_at"?: string,"deduct_from_driver"?: boolean,"deleted_at"?: string | null,"driver_id"?: string | null,"id"?: string,"location"?: string | null,"occurred_at": string,"offence"?: string | null,"plate": string,"reference"?: string | null,"status"?: Database["public"]['Enums']["fine_status"],"tenant_id": string,"trip_id"?: string | null,"updated_at"?: string,"vehicle_id"?: string | null,"void_reason"?: string | null
                  }
                  Update: {
                    "amount"?: number,"black_points"?: number,"created_at"?: string,"deduct_from_driver"?: boolean,"deleted_at"?: string | null,"driver_id"?: string | null,"id"?: string,"location"?: string | null,"occurred_at"?: string,"offence"?: string | null,"plate"?: string,"reference"?: string | null,"status"?: Database["public"]['Enums']["fine_status"],"tenant_id"?: string,"trip_id"?: string | null,"updated_at"?: string,"vehicle_id"?: string | null,"void_reason"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "fines_driver_fk"
      columns: ["tenant_id","driver_id"]
isOneToOne: false
      referencedRelation: "drivers"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "fines_trip_fk"
      columns: ["tenant_id","trip_id"]
isOneToOne: false
      referencedRelation: "trip_margin"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "fines_trip_fk"
      columns: ["tenant_id","trip_id"]
isOneToOne: false
      referencedRelation: "trips"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "fines_vehicle_fk"
      columns: ["tenant_id","vehicle_id"]
isOneToOne: false
      referencedRelation: "vehicle_compliance"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "fines_vehicle_fk"
      columns: ["tenant_id","vehicle_id"]
isOneToOne: false
      referencedRelation: "vehicle_inventory"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "fines_vehicle_fk"
      columns: ["tenant_id","vehicle_id"]
isOneToOne: false
      referencedRelation: "vehicle_pnl"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "fines_vehicle_fk"
      columns: ["tenant_id","vehicle_id"]
isOneToOne: false
      referencedRelation: "vehicles"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "traffic_fines_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "platform_tenants"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "traffic_fines_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "tenants"
      referencedColumns: ["id"]
    }
                  ]
                },"trip_attachments": {
                  Row: {
                    "caption": string | null,"created_at": string,"deleted_at": string | null,"file_name": string,"id": string,"kind": Database["public"]['Enums']["attachment_kind"],"mime_type": string | null,"path": string,"size_bytes": number | null,"tenant_id": string,"trip_id": string,"updated_at": string,"uploaded_by": string | null,"void_reason": string | null
                  }
                  Insert: {
                    "caption"?: string | null,"created_at"?: string,"deleted_at"?: string | null,"file_name": string,"id"?: string,"kind"?: Database["public"]['Enums']["attachment_kind"],"mime_type"?: string | null,"path": string,"size_bytes"?: number | null,"tenant_id": string,"trip_id": string,"updated_at"?: string,"uploaded_by"?: string | null,"void_reason"?: string | null
                  }
                  Update: {
                    "caption"?: string | null,"created_at"?: string,"deleted_at"?: string | null,"file_name"?: string,"id"?: string,"kind"?: Database["public"]['Enums']["attachment_kind"],"mime_type"?: string | null,"path"?: string,"size_bytes"?: number | null,"tenant_id"?: string,"trip_id"?: string,"updated_at"?: string,"uploaded_by"?: string | null,"void_reason"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "trip_attachments_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "platform_tenants"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "trip_attachments_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "tenants"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "trip_attachments_trip_fk"
      columns: ["tenant_id","trip_id"]
isOneToOne: false
      referencedRelation: "trip_margin"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "trip_attachments_trip_fk"
      columns: ["tenant_id","trip_id"]
isOneToOne: false
      referencedRelation: "trips"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "trip_attachments_uploader_fk"
      columns: ["tenant_id","uploaded_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["tenant_id","id"]
    }
                  ]
                },"trip_events": {
                  Row: {
                    "actor_id": string | null,"actor_name": string | null,"at": string,"created_at": string,"from_state": Database["public"]['Enums']["trip_state"] | null,"id": string,"lat": number | null,"lng": number | null,"note": string | null,"tenant_id": string,"to_state": Database["public"]['Enums']["trip_state"],"trip_id": string
                  }
                  Insert: {
                    "actor_id"?: string | null,"actor_name"?: string | null,"at"?: string,"created_at"?: string,"from_state"?: Database["public"]['Enums']["trip_state"] | null,"id"?: string,"lat"?: number | null,"lng"?: number | null,"note"?: string | null,"tenant_id": string,"to_state": Database["public"]['Enums']["trip_state"],"trip_id": string
                  }
                  Update: {
                    "actor_id"?: string | null,"actor_name"?: string | null,"at"?: string,"created_at"?: string,"from_state"?: Database["public"]['Enums']["trip_state"] | null,"id"?: string,"lat"?: number | null,"lng"?: number | null,"note"?: string | null,"tenant_id"?: string,"to_state"?: Database["public"]['Enums']["trip_state"],"trip_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "trip_events_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "platform_tenants"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "trip_events_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "tenants"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "trip_events_trip_fk"
      columns: ["tenant_id","trip_id"]
isOneToOne: false
      referencedRelation: "trip_margin"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "trip_events_trip_fk"
      columns: ["tenant_id","trip_id"]
isOneToOne: false
      referencedRelation: "trips"
      referencedColumns: ["tenant_id","id"]
    }
                  ]
                },"trips": {
                  Row: {
                    "accepted_at": string | null,"agreed_rate": number,"assigned_at": string | null,"at_loading_at": string | null,"at_unloading_at": string | null,"card_rate": number | null,"cargo_type": string | null,"carrier_cost": number,"created_at": string,"created_by": string | null,"currency": string,"customer_id": string,"deleted_at": string | null,"delivered_at": string | null,"destination": string,"destination_site_id": string | null,"detention_charge": number,"detention_hours": number,"distance_km": number | null,"driver_id": string | null,"empty_km": number,"fx_rate": number,"id": string,"loaded_at": string | null,"notes": string | null,"odo_end": number | null,"odo_start": number | null,"origin": string,"origin_site_id": string | null,"other_charges": number,"packages": number | null,"planned_for": string | null,"pod_at": string | null,"pod_path": string | null,"rate_card_id": string | null,"seal_no": string | null,"state": Database["public"]['Enums']["trip_state"],"subcontracted": boolean,"tenant_id": string,"trailer_id": string | null,"trip_no": string,"updated_at": string,"vehicle_id": string | null,"verified_at": string | null,"void_reason": string | null,"waybill_path": string | null,"weight_tons": number | null
                  }
                  Insert: {
                    "accepted_at"?: string | null,"agreed_rate"?: number,"assigned_at"?: string | null,"at_loading_at"?: string | null,"at_unloading_at"?: string | null,"card_rate"?: number | null,"cargo_type"?: string | null,"carrier_cost"?: number,"created_at"?: string,"created_by"?: string | null,"currency"?: string,"customer_id": string,"deleted_at"?: string | null,"delivered_at"?: string | null,"destination": string,"destination_site_id"?: string | null,"detention_charge"?: number,"detention_hours"?: number,"distance_km"?: number | null,"driver_id"?: string | null,"empty_km"?: number,"fx_rate"?: number,"id"?: string,"loaded_at"?: string | null,"notes"?: string | null,"odo_end"?: number | null,"odo_start"?: number | null,"origin": string,"origin_site_id"?: string | null,"other_charges"?: number,"packages"?: number | null,"planned_for"?: string | null,"pod_at"?: string | null,"pod_path"?: string | null,"rate_card_id"?: string | null,"seal_no"?: string | null,"state"?: Database["public"]['Enums']["trip_state"],"subcontracted"?: boolean,"tenant_id": string,"trailer_id"?: string | null,"trip_no": string,"updated_at"?: string,"vehicle_id"?: string | null,"verified_at"?: string | null,"void_reason"?: string | null,"waybill_path"?: string | null,"weight_tons"?: number | null
                  }
                  Update: {
                    "accepted_at"?: string | null,"agreed_rate"?: number,"assigned_at"?: string | null,"at_loading_at"?: string | null,"at_unloading_at"?: string | null,"card_rate"?: number | null,"cargo_type"?: string | null,"carrier_cost"?: number,"created_at"?: string,"created_by"?: string | null,"currency"?: string,"customer_id"?: string,"deleted_at"?: string | null,"delivered_at"?: string | null,"destination"?: string,"destination_site_id"?: string | null,"detention_charge"?: number,"detention_hours"?: number,"distance_km"?: number | null,"driver_id"?: string | null,"empty_km"?: number,"fx_rate"?: number,"id"?: string,"loaded_at"?: string | null,"notes"?: string | null,"odo_end"?: number | null,"odo_start"?: number | null,"origin"?: string,"origin_site_id"?: string | null,"other_charges"?: number,"packages"?: number | null,"planned_for"?: string | null,"pod_at"?: string | null,"pod_path"?: string | null,"rate_card_id"?: string | null,"seal_no"?: string | null,"state"?: Database["public"]['Enums']["trip_state"],"subcontracted"?: boolean,"tenant_id"?: string,"trailer_id"?: string | null,"trip_no"?: string,"updated_at"?: string,"vehicle_id"?: string | null,"verified_at"?: string | null,"void_reason"?: string | null,"waybill_path"?: string | null,"weight_tons"?: number | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "trips_customer_fk"
      columns: ["tenant_id","customer_id"]
isOneToOne: false
      referencedRelation: "customer_pnl"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "trips_customer_fk"
      columns: ["tenant_id","customer_id"]
isOneToOne: false
      referencedRelation: "customers"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "trips_destination_site_fk"
      columns: ["tenant_id","destination_site_id"]
isOneToOne: false
      referencedRelation: "customer_sites"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "trips_driver_fk"
      columns: ["tenant_id","driver_id"]
isOneToOne: false
      referencedRelation: "drivers"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "trips_origin_site_fk"
      columns: ["tenant_id","origin_site_id"]
isOneToOne: false
      referencedRelation: "customer_sites"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "trips_rate_card_fk"
      columns: ["tenant_id","rate_card_id"]
isOneToOne: false
      referencedRelation: "rate_cards"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "trips_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "platform_tenants"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "trips_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "tenants"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "trips_trailer_fk"
      columns: ["tenant_id","trailer_id"]
isOneToOne: false
      referencedRelation: "vehicle_compliance"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "trips_trailer_fk"
      columns: ["tenant_id","trailer_id"]
isOneToOne: false
      referencedRelation: "vehicle_inventory"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "trips_trailer_fk"
      columns: ["tenant_id","trailer_id"]
isOneToOne: false
      referencedRelation: "vehicle_pnl"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "trips_trailer_fk"
      columns: ["tenant_id","trailer_id"]
isOneToOne: false
      referencedRelation: "vehicles"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "trips_vehicle_fk"
      columns: ["tenant_id","vehicle_id"]
isOneToOne: false
      referencedRelation: "vehicle_compliance"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "trips_vehicle_fk"
      columns: ["tenant_id","vehicle_id"]
isOneToOne: false
      referencedRelation: "vehicle_inventory"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "trips_vehicle_fk"
      columns: ["tenant_id","vehicle_id"]
isOneToOne: false
      referencedRelation: "vehicle_pnl"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "trips_vehicle_fk"
      columns: ["tenant_id","vehicle_id"]
isOneToOne: false
      referencedRelation: "vehicles"
      referencedColumns: ["tenant_id","id"]
    }
                  ]
                },"vehicle_doc_types": {
                  Row: {
                    "code": string,"label": string,"note": string | null,"required": boolean,"short_label": string,"sort_order": number
                  }
                  Insert: {
                    "code": string,"label": string,"note"?: string | null,"required"?: boolean,"short_label": string,"sort_order": number
                  }
                  Update: {
                    "code"?: string,"label"?: string,"note"?: string | null,"required"?: boolean,"short_label"?: string,"sort_order"?: number
                  }
                  Relationships: [
                    
                  ]
                },"vehicles": {
                  Row: {
                    "asset_id": string | null,"axle_config": string | null,"baseline_l_per_100km": number | null,"capacity_tons": number | null,"code": string,"company_vehicle_id": string | null,"created_at": string,"deleted_at": string | null,"engine_no": string | null,"equipment_type": string | null,"fuel": Database["public"]['Enums']["fuel_type"],"gvw_kg": number | null,"id": string,"kind": Database["public"]['Enums']["vehicle_kind"],"make": string | null,"model": string | null,"monthly_depreciation": number,"monthly_insurance": number,"notes": string | null,"odometer": number,"ownership": Database["public"]['Enums']["ownership_kind"],"plate": string,"purchase_cost": number | null,"purchase_date": string | null,"seats": number | null,"status": Database["public"]['Enums']["vehicle_status"],"tag": string | null,"tank_litres": number | null,"tenant_id": string,"updated_at": string,"vin": string | null,"void_reason": string | null,"year": number | null
                  }
                  Insert: {
                    "asset_id"?: string | null,"axle_config"?: string | null,"baseline_l_per_100km"?: number | null,"capacity_tons"?: number | null,"code": string,"company_vehicle_id"?: string | null,"created_at"?: string,"deleted_at"?: string | null,"engine_no"?: string | null,"equipment_type"?: string | null,"fuel"?: Database["public"]['Enums']["fuel_type"],"gvw_kg"?: number | null,"id"?: string,"kind"?: Database["public"]['Enums']["vehicle_kind"],"make"?: string | null,"model"?: string | null,"monthly_depreciation"?: number,"monthly_insurance"?: number,"notes"?: string | null,"odometer"?: number,"ownership"?: Database["public"]['Enums']["ownership_kind"],"plate": string,"purchase_cost"?: number | null,"purchase_date"?: string | null,"seats"?: number | null,"status"?: Database["public"]['Enums']["vehicle_status"],"tag"?: string | null,"tank_litres"?: number | null,"tenant_id": string,"updated_at"?: string,"vin"?: string | null,"void_reason"?: string | null,"year"?: number | null
                  }
                  Update: {
                    "asset_id"?: string | null,"axle_config"?: string | null,"baseline_l_per_100km"?: number | null,"capacity_tons"?: number | null,"code"?: string,"company_vehicle_id"?: string | null,"created_at"?: string,"deleted_at"?: string | null,"engine_no"?: string | null,"equipment_type"?: string | null,"fuel"?: Database["public"]['Enums']["fuel_type"],"gvw_kg"?: number | null,"id"?: string,"kind"?: Database["public"]['Enums']["vehicle_kind"],"make"?: string | null,"model"?: string | null,"monthly_depreciation"?: number,"monthly_insurance"?: number,"notes"?: string | null,"odometer"?: number,"ownership"?: Database["public"]['Enums']["ownership_kind"],"plate"?: string,"purchase_cost"?: number | null,"purchase_date"?: string | null,"seats"?: number | null,"status"?: Database["public"]['Enums']["vehicle_status"],"tag"?: string | null,"tank_litres"?: number | null,"tenant_id"?: string,"updated_at"?: string,"vin"?: string | null,"void_reason"?: string | null,"year"?: number | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "vehicles_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "platform_tenants"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "vehicles_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "tenants"
      referencedColumns: ["id"]
    }
                  ]
                },"vendors": {
                  Row: {
                    "category": string,"code": string,"contact_name": string | null,"created_at": string,"deleted_at": string | null,"email": string | null,"id": string,"is_carrier": boolean,"name": string,"notes": string | null,"payment_terms_days": number,"phone": string | null,"tax_number": string | null,"tenant_id": string,"updated_at": string,"void_reason": string | null
                  }
                  Insert: {
                    "category"?: string,"code": string,"contact_name"?: string | null,"created_at"?: string,"deleted_at"?: string | null,"email"?: string | null,"id"?: string,"is_carrier"?: boolean,"name": string,"notes"?: string | null,"payment_terms_days"?: number,"phone"?: string | null,"tax_number"?: string | null,"tenant_id": string,"updated_at"?: string,"void_reason"?: string | null
                  }
                  Update: {
                    "category"?: string,"code"?: string,"contact_name"?: string | null,"created_at"?: string,"deleted_at"?: string | null,"email"?: string | null,"id"?: string,"is_carrier"?: boolean,"name"?: string,"notes"?: string | null,"payment_terms_days"?: number,"phone"?: string | null,"tax_number"?: string | null,"tenant_id"?: string,"updated_at"?: string,"void_reason"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "vendors_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "platform_tenants"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "vendors_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "tenants"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            "customer_pnl": {
                  Row: {
                    "code": string | null,"id": string | null,"margin": number | null,"margin_pct": number | null,"name": string | null,"outstanding": number | null,"revenue": number | null,"tenant_id": string | null,"trip_count": number | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "customers_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "platform_tenants"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "customers_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "tenants"
      referencedColumns: ["id"]
    }
                  ]
                },"document_expiries": {
                  Row: {
                    "days_left": number | null,"doc_type": string | null,"driver_id": string | null,"expires_on": string | null,"id": string | null,"number": string | null,"owner_kind": Database["public"]['Enums']["doc_owner"] | null,"state": Database["public"]['Enums']["doc_status"] | null,"subject": string | null,"tenant_id": string | null,"vehicle_id": string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "documents_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "platform_tenants"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "documents_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "tenants"
      referencedColumns: ["id"]
    }
                  ]
                },"operating_costs": {
                  Row: {
                    "amount": number | null,"category": string | null,"category_code": string | null,"description": string | null,"driver_id": string | null,"driver_name": string | null,"has_receipt": boolean | null,"id": string | null,"is_overhead": boolean | null,"method": Database["public"]['Enums']["pay_method"] | null,"plate": string | null,"spent_on": string | null,"status": Database["public"]['Enums']["expense_status"] | null,"tenant_id": string | null,"trip_id": string | null,"trip_no": string | null,"vehicle_code": string | null,"vehicle_id": string | null,"vendor_name": string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "expenses_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "platform_tenants"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "expenses_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "tenants"
      referencedColumns: ["id"]
    }
                  ]
                },"partner_statements": {
                  Row: {
                    "adjustments": number | null,"balance": number | null,"capital_in": number | null,"capital_out": number | null,"drawings": number | null,"name": string | null,"ownership_pct": number | null,"partner_id": string | null,"profit_share": number | null,"tenant_id": string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "partners_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "platform_tenants"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "partners_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "tenants"
      referencedColumns: ["id"]
    }
                  ]
                },"payables_aging": {
                  Row: {
                    "bill_date": string | null,"bill_no": string | null,"bucket": string | null,"days_overdue": number | null,"due_date": string | null,"id": string | null,"outstanding": number | null,"paid_amount": number | null,"tenant_id": string | null,"total": number | null,"vendor_id": string | null,"vendor_name": string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "bills_vendor_fk"
      columns: ["tenant_id","vendor_id"]
isOneToOne: false
      referencedRelation: "vendors"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "supplier_bills_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "platform_tenants"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "supplier_bills_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "tenants"
      referencedColumns: ["id"]
    }
                  ]
                },"platform_tenants": {
                  Row: {
                    "base_currency": string | null,"country": string | null,"created_at": string | null,"drivers": number | null,"id": string | null,"invoiced": number | null,"last_activity": string | null,"legal_name": string | null,"name": string | null,"plan": Database["public"]['Enums']["tenant_plan"] | null,"slug": string | null,"status": Database["public"]['Enums']["tenant_status"] | null,"trips": number | null,"users": number | null,"vehicle_limit": number | null,"vehicles": number | null
                  }
                  Insert: {
                           "base_currency"?: string | null,"country"?: string | null,"created_at"?: string | null,"drivers"?: never,"id"?: string | null,"invoiced"?: never,"last_activity"?: never,"legal_name"?: string | null,"name"?: string | null,"plan"?: Database["public"]['Enums']["tenant_plan"] | null,"slug"?: string | null,"status"?: Database["public"]['Enums']["tenant_status"] | null,"trips"?: never,"users"?: never,"vehicle_limit"?: number | null,"vehicles"?: never
                         }
                        Update: {
                           "base_currency"?: string | null,"country"?: string | null,"created_at"?: string | null,"drivers"?: never,"id"?: string | null,"invoiced"?: never,"last_activity"?: never,"legal_name"?: string | null,"name"?: string | null,"plan"?: Database["public"]['Enums']["tenant_plan"] | null,"slug"?: string | null,"status"?: Database["public"]['Enums']["tenant_status"] | null,"trips"?: never,"users"?: never,"vehicle_limit"?: number | null,"vehicles"?: never
                         }
                        Relationships: [
                    
                  ]
                },"quotation_pipeline": {
                  Row: {
                    "cargo_type": string | null,"converted_trip_id": string | null,"created_at": string | null,"customer_code": string | null,"customer_id": string | null,"customer_name": string | null,"days_left": number | null,"decided_on": string | null,"deleted_at": string | null,"destination": string | null,"id": string | null,"is_expiring": boolean | null,"is_lapsed": boolean | null,"issued_on": string | null,"lost_reason": string | null,"notes": string | null,"origin": string | null,"quote_no": string | null,"status": Database["public"]['Enums']["quote_status"] | null,"subtotal": number | null,"tax_amount": number | null,"tenant_id": string | null,"total": number | null,"updated_at": string | null,"valid_until": string | null,"void_reason": string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "quotations_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "platform_tenants"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "quotations_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "tenants"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "quotes_customer_fk"
      columns: ["tenant_id","customer_id"]
isOneToOne: false
      referencedRelation: "customer_pnl"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "quotes_customer_fk"
      columns: ["tenant_id","customer_id"]
isOneToOne: false
      referencedRelation: "customers"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "quotes_trip_fk"
      columns: ["tenant_id","converted_trip_id"]
isOneToOne: false
      referencedRelation: "trip_margin"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "quotes_trip_fk"
      columns: ["tenant_id","converted_trip_id"]
isOneToOne: false
      referencedRelation: "trips"
      referencedColumns: ["tenant_id","id"]
    }
                  ]
                },"receivables_aging": {
                  Row: {
                    "bucket": string | null,"customer_id": string | null,"customer_name": string | null,"days_overdue": number | null,"due_on": string | null,"id": string | null,"invoice_no": string | null,"issued_on": string | null,"outstanding": number | null,"paid_amount": number | null,"tenant_id": string | null,"total": number | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "invoices_customer_fk"
      columns: ["tenant_id","customer_id"]
isOneToOne: false
      referencedRelation: "customer_pnl"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "invoices_customer_fk"
      columns: ["tenant_id","customer_id"]
isOneToOne: false
      referencedRelation: "customers"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "invoices_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "platform_tenants"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "invoices_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "tenants"
      referencedColumns: ["id"]
    }
                  ]
                },"revenue_lines": {
                  Row: {
                    "customer_id": string | null,"customer_name": string | null,"detention": number | null,"due_on": string | null,"id": string | null,"invoice_no": string | null,"issued_on": string | null,"line_count": number | null,"outstanding": number | null,"paid_amount": number | null,"status": Database["public"]['Enums']["invoice_status"] | null,"subtotal": number | null,"tax_amount": number | null,"tenant_id": string | null,"total": number | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "invoices_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "platform_tenants"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "invoices_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "tenants"
      referencedColumns: ["id"]
    }
                  ]
                },"trip_margin": {
                  Row: {
                    "actual_km": number | null,"agreed_rate": number | null,"card_rate": number | null,"carrier_cost": number | null,"customer_id": string | null,"customer_name": string | null,"destination": string | null,"detention_charge": number | null,"detention_hours": number | null,"distance_km": number | null,"driver_cost": number | null,"driver_id": string | null,"driver_name": string | null,"expenses": number | null,"fixed_cost": number | null,"fuel_cost": number | null,"id": string | null,"margin": number | null,"origin": string | null,"other_charges": number | null,"planned_for": string | null,"revenue": number | null,"state": Database["public"]['Enums']["trip_state"] | null,"tenant_id": string | null,"trip_no": string | null,"under_rate": boolean | null,"vehicle_code": string | null,"vehicle_id": string | null,"vehicle_plate": string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "trips_customer_fk"
      columns: ["tenant_id","customer_id"]
isOneToOne: false
      referencedRelation: "customer_pnl"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "trips_customer_fk"
      columns: ["tenant_id","customer_id"]
isOneToOne: false
      referencedRelation: "customers"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "trips_driver_fk"
      columns: ["tenant_id","driver_id"]
isOneToOne: false
      referencedRelation: "drivers"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "trips_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "platform_tenants"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "trips_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "tenants"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "trips_vehicle_fk"
      columns: ["tenant_id","vehicle_id"]
isOneToOne: false
      referencedRelation: "vehicle_compliance"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "trips_vehicle_fk"
      columns: ["tenant_id","vehicle_id"]
isOneToOne: false
      referencedRelation: "vehicle_inventory"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "trips_vehicle_fk"
      columns: ["tenant_id","vehicle_id"]
isOneToOne: false
      referencedRelation: "vehicle_pnl"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "trips_vehicle_fk"
      columns: ["tenant_id","vehicle_id"]
isOneToOne: false
      referencedRelation: "vehicles"
      referencedColumns: ["tenant_id","id"]
    }
                  ]
                },"vehicle_compliance": {
                  Row: {
                    "applicable": Json | null,"company_vehicle_id": string | null,"days_left": Json | null,"equipment_type": string | null,"expired": number | null,"expiring": number | null,"held": number | null,"id": string | null,"make": string | null,"missing_any": number | null,"missing_required": number | null,"model": string | null,"plate": string | null,"states": Json | null,"status": Database["public"]['Enums']["vehicle_status"] | null,"tenant_id": string | null,"total": number | null,"vehicle_code": string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "vehicles_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "platform_tenants"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "vehicles_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "tenants"
      referencedColumns: ["id"]
    }
                  ]
                },"vehicle_doc_current": {
                  Row: {
                    "code": string | null,"days_left": number | null,"doc_type": string | null,"document_id": string | null,"expires_on": string | null,"file_path": string | null,"issued_on": string | null,"issuing_authority": string | null,"notes": string | null,"number": string | null,"renewal_cost": number | null,"state": string | null,"tenant_id": string | null,"vehicle_id": string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "documents_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "platform_tenants"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "documents_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "tenants"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "documents_vehicle_fk"
      columns: ["tenant_id","vehicle_id"]
isOneToOne: false
      referencedRelation: "vehicle_compliance"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "documents_vehicle_fk"
      columns: ["tenant_id","vehicle_id"]
isOneToOne: false
      referencedRelation: "vehicle_inventory"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "documents_vehicle_fk"
      columns: ["tenant_id","vehicle_id"]
isOneToOne: false
      referencedRelation: "vehicle_pnl"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "documents_vehicle_fk"
      columns: ["tenant_id","vehicle_id"]
isOneToOne: false
      referencedRelation: "vehicles"
      referencedColumns: ["tenant_id","id"]
    }
                  ]
                },"vehicle_inventory": {
                  Row: {
                    "asset_id": string | null,"assigned_driver": string | null,"assigned_driver_id": string | null,"assigned_trip": string | null,"axle_config": string | null,"baseline_l_per_100km": number | null,"capacity_tons": number | null,"code": string | null,"company_vehicle_id": string | null,"created_at": string | null,"engine_no": string | null,"equipment_type": string | null,"expired_docs": number | null,"expiring_docs": number | null,"fuel": Database["public"]['Enums']["fuel_type"] | null,"gvw_kg": number | null,"held": number | null,"id": string | null,"kind": Database["public"]['Enums']["vehicle_kind"] | null,"make": string | null,"missing_any": number | null,"missing_required": number | null,"model": string | null,"monthly_depreciation": number | null,"monthly_insurance": number | null,"next_expiry": string | null,"next_expiry_code": string | null,"next_expiry_days": number | null,"next_expiry_state": string | null,"next_expiry_type": string | null,"notes": string | null,"odometer": number | null,"ownership": Database["public"]['Enums']["ownership_kind"] | null,"plate": string | null,"purchase_cost": number | null,"purchase_date": string | null,"seats": number | null,"status": Database["public"]['Enums']["vehicle_status"] | null,"tag": string | null,"tank_litres": number | null,"tenant_id": string | null,"total": number | null,"trip_state": Database["public"]['Enums']["trip_state"] | null,"vin": string | null,"year": number | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "vehicles_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "platform_tenants"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "vehicles_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "tenants"
      referencedColumns: ["id"]
    }
                  ]
                },"vehicle_pnl": {
                  Row: {
                    "code": string | null,"cost_per_km": number | null,"direct_cost": number | null,"id": string | null,"kind": Database["public"]['Enums']["vehicle_kind"] | null,"maintenance_cost": number | null,"margin": number | null,"odometer": number | null,"plate": string | null,"revenue": number | null,"status": Database["public"]['Enums']["vehicle_status"] | null,"tenant_id": string | null,"total_km": number | null,"trip_count": number | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "vehicles_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "platform_tenants"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "vehicles_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "tenants"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Functions: {
            "account_ledger":
{ Args: { "p_code": string,"p_from": string,"p_to": string }; Returns: {
              "credit": number,"debit": number,"entry_date": string,"entry_no": string,"memo": string,"running": number,"source": Database["public"]['Enums']["journal_source"]
            }[]
                           },
"acct":
{ Args: { "p_code": string,"p_tenant": string }; Returns: string
                           },
"advance_trip":
{ Args: { "p_lat"?: number,"p_lng"?: number,"p_note"?: string,"p_to": Database["public"]['Enums']["trip_state"],"p_trip_id": string }; Returns: {
              "accepted_at": string | null,
"agreed_rate": number,
"assigned_at": string | null,
"at_loading_at": string | null,
"at_unloading_at": string | null,
"card_rate": number | null,
"cargo_type": string | null,
"carrier_cost": number,
"created_at": string,
"created_by": string | null,
"currency": string,
"customer_id": string,
"deleted_at": string | null,
"delivered_at": string | null,
"destination": string,
"destination_site_id": string | null,
"detention_charge": number,
"detention_hours": number,
"distance_km": number | null,
"driver_id": string | null,
"empty_km": number,
"fx_rate": number,
"id": string,
"loaded_at": string | null,
"notes": string | null,
"odo_end": number | null,
"odo_start": number | null,
"origin": string,
"origin_site_id": string | null,
"other_charges": number,
"packages": number | null,
"planned_for": string | null,
"pod_at": string | null,
"pod_path": string | null,
"rate_card_id": string | null,
"seal_no": string | null,
"state": Database["public"]['Enums']["trip_state"],
"subcontracted": boolean,
"tenant_id": string,
"trailer_id": string | null,
"trip_no": string,
"updated_at": string,
"vehicle_id": string | null,
"verified_at": string | null,
"void_reason": string | null,
"waybill_path": string | null,
"weight_tons": number | null
            }
                          SetofOptions: {
        from: "*"
        to: "trips"
        isOneToOne: true
        isSetofReturn: false
      } },
"already_posted":
{ Args: { "p_col": string,"p_id": string }; Returns: boolean
                           },
"approve_period":
{ Args: { "p_approve": boolean,"p_comment"?: string,"p_period": string }; Returns: {
              "closed_at": string | null,
"closed_by": string | null,
"created_at": string,
"ends_on": string,
"expenses": number,
"id": string,
"month": number,
"net_profit": number,
"revenue": number,
"starts_on": string,
"status": Database["public"]['Enums']["period_status"],
"tenant_id": string,
"unreceipted": number,
"updated_at": string,
"year": number
            }
                          SetofOptions: {
        from: "*"
        to: "periods"
        isOneToOne: true
        isSetofReturn: false
      } },
"assert_period_open":
{ Args: { "p_on": string,"p_tenant": string }; Returns: undefined
                           },
"attach_standard_triggers":
{ Args: { "p_table": string }; Returns: undefined
                           },
"auth_driver_id":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"auth_role":
{ Args: Record<PropertyKey, never>; Returns: Database["public"]['Enums']["user_role"]
                           },
"auth_tenant_id":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"balance_sheet":
{ Args: { "p_as_of"?: string }; Returns: {
              "amount": number,"code": string,"name": string,"type": Database["public"]['Enums']["account_type"]
            }[]
                           },
"check_tenant_isolation":
{ Args: Record<PropertyKey, never>; Returns: {
              "problem": string,"table_name": string
            }[]
                           },
"compute_period":
{ Args: { "p_month": number,"p_tenant": string,"p_year": number }; Returns: {
              "expenses": number,"net_profit": number,"revenue": number,"unreceipted": number
            }[]
                           },
"dashboard_summary":
{ Args: { "p_from": string,"p_to": string }; Returns: Json
                           },
"document_state":
{ Args: { "p_expires": string }; Returns: Database["public"]['Enums']["doc_status"]
                           },
"is_finance":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"is_manager":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"is_partner":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"is_platform_admin":
{ Args: { "p_user": string }; Returns: boolean
                           },
"log_platform_access":
{ Args: { "p_actor": string,"p_actor_name": string,"p_tenant": string,"p_what": string }; Returns: undefined
                           },
"next_journal_no":
{ Args: { "p_tenant": string }; Returns: string
                           },
"next_trip_no":
{ Args: { "p_tenant": string }; Returns: string
                           },
"post_entry":
{ Args: { "p_bill"?: string,"p_date": string,"p_expense"?: string,"p_fuel"?: string,"p_invoice"?: string,"p_lines": Json,"p_memo": string,"p_payment"?: string,"p_post"?: boolean,"p_ref"?: string,"p_source": Database["public"]['Enums']["journal_source"],"p_tenant": string,"p_trip"?: string }; Returns: string
                           },
"profit_and_loss":
{ Args: { "p_from": string,"p_to": string }; Returns: {
              "amount": number,"code": string,"name": string,"type": Database["public"]['Enums']["account_type"]
            }[]
                           },
"provision_tenant":
{ Args: { "p_actor": string,"p_actor_name": string,"p_admin_name": string,"p_country": string,"p_legal_name"?: string,"p_name": string,"p_plan"?: Database["public"]['Enums']["tenant_plan"],"p_slug": string,"p_vehicle_limit"?: number }; Returns: string
                           },
"reverse_entry":
{ Args: { "p_entry": string,"p_reason": string }; Returns: string
                           },
"seed_chart_of_accounts":
{ Args: { "p_tenant": string }; Returns: undefined
                           },
"seed_expense_categories":
{ Args: { "p_tenant": string }; Returns: undefined
                           },
"set_tenant_status":
{ Args: { "p_actor": string,"p_actor_name": string,"p_reason": string,"p_status": Database["public"]['Enums']["tenant_status"],"p_tenant": string }; Returns: undefined
                           },
"submit_period_for_approval":
{ Args: { "p_month": number,"p_tenant": string,"p_year": number }; Returns: {
              "closed_at": string | null,
"closed_by": string | null,
"created_at": string,
"ends_on": string,
"expenses": number,
"id": string,
"month": number,
"net_profit": number,
"revenue": number,
"starts_on": string,
"status": Database["public"]['Enums']["period_status"],
"tenant_id": string,
"unreceipted": number,
"updated_at": string,
"year": number
            }
                          SetofOptions: {
        from: "*"
        to: "periods"
        isOneToOne: true
        isSetofReturn: false
      } },
"trial_balance":
{ Args: { "p_as_of"?: string }; Returns: {
              "balance": number,"code": string,"credit": number,"debit": number,"name": string,"side": Database["public"]['Enums']["normal_side"],"type": Database["public"]['Enums']["account_type"]
            }[]
                           },
"vat_return":
{ Args: { "p_from": string,"p_to": string }; Returns: {
              "input_tax": number,"net_purchases": number,"net_sales": number,"output_tax": number,"payable": number
            }[]
                           },
"vehicle_doc_code":
{ Args: { "p_type": string }; Returns: string
                           }
          }
          Enums: {
            "account_type": "asset"|"liability"|"equity"|"income"|"expense","attachment_kind": "pod"|"photo"|"document"|"weighbridge"|"other","bill_status": "draft"|"pending"|"approved"|"rejected","dispute_status": "open"|"answered"|"resolved"|"withdrawn","doc_owner": "driver"|"vehicle"|"tenant"|"customer"|"vendor","doc_status": "valid"|"expiring"|"expired"|"missing","driver_status": "active"|"on_leave"|"abroad"|"suspended"|"exited","expense_status": "draft"|"submitted"|"approved"|"rejected","fine_status": "open"|"assigned"|"disputed"|"paid"|"waived","float_kind": "advance"|"expense"|"return"|"adjustment"|"deduction","fuel_type": "diesel"|"petrol"|"electric"|"hybrid"|"cng"|"lpg","invoice_status": "draft"|"sent"|"part_paid"|"paid"|"overdue"|"void","journal_source": "manual"|"invoice"|"credit_note"|"supplier_bill"|"payment_received"|"payment_made"|"payroll"|"fuel"|"expense"|"depreciation"|"opening_balance"|"adjustment"|"partner","journal_status": "draft"|"posted"|"void","maint_kind": "service"|"repair"|"inspection"|"tyres"|"breakdown"|"accident","maint_status": "planned"|"in_progress"|"completed"|"cancelled","normal_side": "debit"|"credit","ownership_kind": "owned"|"leased"|"financed","partner_txn": "capital_in"|"capital_out"|"drawing"|"profit_share"|"adjustment","pay_method": "cash_float"|"company_card"|"bank"|"credit"|"owner_paid","pay_status": "unpaid"|"partial"|"paid","period_status": "open"|"pending_approval"|"closed","po_status": "inquiry"|"submitted"|"approved"|"rejected"|"ordered"|"partial"|"received"|"cancelled","quote_status": "draft"|"sent"|"accepted"|"rejected"|"expired"|"revised","rate_basis": "per_trip"|"per_tonne"|"per_km"|"daily","tenant_plan": "trial"|"starter"|"growth"|"fleet"|"enterprise","tenant_status": "active"|"suspended"|"cancelled","trip_state": "created"|"assigned"|"accepted"|"at_loading"|"loaded"|"in_transit"|"at_unloading"|"delivered"|"pod_uploaded"|"verified"|"invoiced"|"paid"|"cancelled","user_role": "owner"|"partner"|"operations"|"accountant"|"mechanic"|"driver","vehicle_kind": "truck"|"trailer"|"pickup"|"van"|"equipment","vehicle_status": "available"|"on_trip"|"workshop"|"idle"|"out_of_service"|"sold"|"breakdown"|"document_expiry"|"returned"|"inactive"
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Insert: infer I
    }
    ? I
    : never
  : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Update: infer U
    }
    ? U
    : never
  : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "graphql_public": {
          Enums: {
            
          }
        },"public": {
          Enums: {
            "account_type": ["asset", "liability", "equity", "income", "expense"],"attachment_kind": ["pod", "photo", "document", "weighbridge", "other"],"bill_status": ["draft", "pending", "approved", "rejected"],"dispute_status": ["open", "answered", "resolved", "withdrawn"],"doc_owner": ["driver", "vehicle", "tenant", "customer", "vendor"],"doc_status": ["valid", "expiring", "expired", "missing"],"driver_status": ["active", "on_leave", "abroad", "suspended", "exited"],"expense_status": ["draft", "submitted", "approved", "rejected"],"fine_status": ["open", "assigned", "disputed", "paid", "waived"],"float_kind": ["advance", "expense", "return", "adjustment", "deduction"],"fuel_type": ["diesel", "petrol", "electric", "hybrid", "cng", "lpg"],"invoice_status": ["draft", "sent", "part_paid", "paid", "overdue", "void"],"journal_source": ["manual", "invoice", "credit_note", "supplier_bill", "payment_received", "payment_made", "payroll", "fuel", "expense", "depreciation", "opening_balance", "adjustment", "partner"],"journal_status": ["draft", "posted", "void"],"maint_kind": ["service", "repair", "inspection", "tyres", "breakdown", "accident"],"maint_status": ["planned", "in_progress", "completed", "cancelled"],"normal_side": ["debit", "credit"],"ownership_kind": ["owned", "leased", "financed"],"partner_txn": ["capital_in", "capital_out", "drawing", "profit_share", "adjustment"],"pay_method": ["cash_float", "company_card", "bank", "credit", "owner_paid"],"pay_status": ["unpaid", "partial", "paid"],"period_status": ["open", "pending_approval", "closed"],"po_status": ["inquiry", "submitted", "approved", "rejected", "ordered", "partial", "received", "cancelled"],"quote_status": ["draft", "sent", "accepted", "rejected", "expired", "revised"],"rate_basis": ["per_trip", "per_tonne", "per_km", "daily"],"tenant_plan": ["trial", "starter", "growth", "fleet", "enterprise"],"tenant_status": ["active", "suspended", "cancelled"],"trip_state": ["created", "assigned", "accepted", "at_loading", "loaded", "in_transit", "at_unloading", "delivered", "pod_uploaded", "verified", "invoiced", "paid", "cancelled"],"user_role": ["owner", "partner", "operations", "accountant", "mechanic", "driver"],"vehicle_kind": ["truck", "trailer", "pickup", "van", "equipment"],"vehicle_status": ["available", "on_trip", "workshop", "idle", "out_of_service", "sold", "breakdown", "document_expiry", "returned", "inactive"]
          }
        }
} as const

