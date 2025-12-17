import { createApi, fetchBaseQuery } from "@reduxjs/toolkit/query/react";

export const teacherApi = createApi({
  reducerPath: "teacherApi",
  baseQuery: fetchBaseQuery({
    baseUrl: "http://localhost:8080/api/teachers",
    credentials: "include",
  }),
  tagTypes: ["TeacherProfile"],
  endpoints: (builder) => ({
    // GET teacher profile
    getTeacherProfile: builder.query<any, void>({
      query: () => "/me",
      transformResponse: (response: any) => response.data,
      providesTags: ["TeacherProfile"],
    }),

    // UPDATE teacher profile
    updateTeacherProfile: builder.mutation<any, FormData>({
      query: (formData) => ({
        url: "/update",
        method: "PUT",
        body: formData,
      }),
      transformResponse: (response: any) => response.data,
      invalidatesTags: ["TeacherProfile"],
    }),

    // GET all teachers (public)
    getAllTeachers: builder.query<any, void>({
      query: () => "/",
      transformResponse: (response: any) => response.data?.teachers || [],
      providesTags: ["TeacherProfile"],
    }),
  }),
});

export const {
  useGetTeacherProfileQuery,
  useUpdateTeacherProfileMutation,
  useGetAllTeachersQuery,
} = teacherApi;
