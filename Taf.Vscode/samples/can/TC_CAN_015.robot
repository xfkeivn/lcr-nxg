*** Settings ***
    Documentation        验证 gateway.dbc 中 BrakeMsg.ParkingBrake（驻车制动）信号值 >= 0
    Library        BuiltIn
    Library        CAN

*** Variables ***

*** Test Cases ***
CAN BrakeMsg.ParkingBrake 信号验证
    [Tags]    can    dbc    gateway    auto
    [Documentation]    验证 gateway.dbc 中 BrakeMsg.ParkingBrake（驻车制动）信号值 >= 0
    [Setup]    Run Keywords    Log    [TC_CAN_015] 准备 CAN 通道 ${CAN.Ch0}    AND    Log    DBC: gateway.dbc / BrakeMsg (0x102)
    [Teardown]    Log    [TC_CAN_015] CAN 信号验证完成
    Log    开始验证 CAN.Gateway.BrakeMsg.ParkingBrake
    Assert Signal    ${CAN.Ch0}    ${CAN.Gateway.BrakeMsg}    ${CAN.Gateway.BrakeMsg.ParkingBrake}    >= 0
    Log    CAN.Gateway.BrakeMsg.ParkingBrake 断言通过: >= 0

*** Keywords ***
