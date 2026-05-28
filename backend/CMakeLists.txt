cmake_minimum_required(VERSION 3.14)
project(CarWasherFFT)

set(CMAKE_CXX_STANDARD 17)
set(CMAKE_CXX_STANDARD_REQUIRED ON)

set(CMAKE_EXPORT_COMPILE_COMMANDS ON)

if(APPLE)
    set(OPENSSL_ROOT_DIR "/opt/homebrew/opt/openssl")
endif()

find_package(OpenSSL REQUIRED)

find_package(ZLIB REQUIRED)

include_directories(
    ${CMAKE_SOURCE_DIR}/include
    ${CMAKE_SOURCE_DIR}/lib
    ${OPENSSL_INCLUDE_DIR}
    /opt/homebrew/opt/asio/include
)

file(GLOB SOURCES
    ${CMAKE_SOURCE_DIR}/src/*.cpp
)

add_executable(carwasher_fft_server ${SOURCES})

target_link_libraries(carwasher_fft_server
    PRIVATE
    ${OPENSSL_LIBRARIES}
    ZLIB::ZLIB
    pthread
)

if(APPLE)
    target_link_libraries(carwasher_fft_server PRIVATE "-framework CoreFoundation")
endif()

target_compile_options(carwasher_fft_server PRIVATE
    $<$<CXX_COMPILER_ID:MSVC>:/W4>
    $<$<NOT:$<CXX_COMPILER_ID:MSVC>>:-Wall -Wextra -O2>
)