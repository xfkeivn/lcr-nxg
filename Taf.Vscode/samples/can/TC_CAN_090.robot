*** Settings ***
    Documentation        验证 gateway.dbc 中 ParkingMsg.ParkDistanceRear（后方距离）信号值 >= 0
    Library        BuiltIn
    Library        CAN

*** Variables ***

*** Test Cases ***
CAN ParkingMsg.ParkDistanceRear 信号验证
    [Tags]    can    dbc    gateway    auto
    [Documentation]    验证 gateway.dbc 中 ParkingMsg.ParkDistanceRear（后方距离）信号值 >= 0
    [Setup]    Run Keywords    Log    [TC_CAN_090] 准备 CAN 通道 ${CAN.Ch0}    AND    Log    DBC: gateway.dbc / ParkingMsg (0x115)
    [Teardown]    Log    [TC_CAN_090] CAN 信号验证完成
    Log    开始验证 CAN.Gateway.ParkingMsg.ParkDistanceRear
    Assert Signal    ${CAN.Ch0}    ${CAN.Gateway.ParkingMsg}    ${CAN.Gateway.ParkingMsg.ParkDistanceRear}    >= 0
    Log    CAN.Gateway.ParkingMsg.ParkDistanceRear 断言通过: >= 0

*** Keywords ***
